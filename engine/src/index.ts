import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { loadAddresses } from "./addresses.js";
import { startApi } from "./api.js";
import { createActivateService } from "./activate.js";
import { createActivateChain } from "./activate-chain.js";
import { assertLiveChain, assertProfileRunnable, resolveProfile, rpcUrlFor, statePath } from "./chain.js";
import { engineDefaults } from "./config.js";
import { loadState } from "./store.js";
import { publicClient, refreshPrices, runTick, walletFromEnv } from "./service.js";
import { shouldRefreshCheckpoint } from "./price-refresh.js";
import { snapshotOf } from "./snapshot.js";
import { createMutex } from "./mutex.js";

function loadDotEnv() {
  // Keys stay in the environment. This process never prints them.
  // Reads ENGINE_ENV_FILE, or .env in the working directory. Values already set in the environment win.
  const file = process.env.ENGINE_ENV_FILE ?? path.resolve(".env");
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq < 1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

async function main() {
  loadDotEnv();
  const profile = resolveProfile();
  assertProfileRunnable(profile);
  const execute = process.env.ENGINE_EXECUTE === "1";
  const addresses = loadAddresses();
  const rpcUrl = rpcUrlFor(profile);
  const file = statePath(profile);
  const port = Number(process.env.ENGINE_PORT ?? 8787);
  let state = await loadState(file);
  const client = publicClient(rpcUrl);
  const liveChain = await client.getChainId();
  assertLiveChain(liveChain, profile);
  if (execute && !process.env.OPERATOR_PRIVATE_KEY) {
    throw new Error("ENGINE_EXECUTE=1 requires OPERATOR_PRIVATE_KEY. It must be a different key from the deployer. No transaction was sent.");
  }
  const wallet = process.env.OPERATOR_PRIVATE_KEY ? walletFromEnv() : null;
  let lastPriceRefresh = 0;
  let block: number | null = null;
  let latencyMs: number | null = null;
  let notifyApi = () => {};
  const mutex = createMutex();
  const activate = createActivateService(
    createActivateChain({
      client,
      wallet,
      addresses,
      mutex,
      refresh: async () => {
        const span = process.env.ENGINE_BLOCK_SPAN ? BigInt(process.env.ENGINE_BLOCK_SPAN) : undefined;
        const result = await runTick({ client, wallet: execute ? wallet : null, execute, addresses, state, file, span });
        state = result.state;
        block = Number(await client.getBlockNumber());
        notifyApi();
      },
    }),
  );
  const api = await startApi(port, () => snapshotOf(state, Math.floor(Date.now() / 1000), block, latencyMs), {
    activate,
    execute: () => execute,
    hasSigner: () => Boolean(wallet),
  });
  notifyApi = api.notify;
  console.log(`Mimiqo engine listening on :${port}. ${profile.name} chain ${liveChain} (${profile.nativeSymbol}). ${execute ? "Sending with the operator key." : "Watch-only. No transactions will be sent."}`);
  const interval = Number(process.env.POLL_INTERVAL_MS ?? engineDefaults(profile).pollIntervalMs);
  let stopped = false;
  const shutdown = async () => {
    stopped = true;
    await api.close();
  };
  process.on("SIGINT", () => void shutdown().then(() => process.exit(0)));
  process.on("SIGTERM", () => void shutdown().then(() => process.exit(0)));
  while (!stopped) {
    const started = Date.now();
    try {
      await mutex.runExclusive(async () => {
        if (execute && wallet && shouldRefreshCheckpoint(lastPriceRefresh, Date.now())) {
          try {
            await refreshPrices({ client, wallet, addresses });
            lastPriceRefresh = Date.now();
          } catch (error) {
            console.error(error instanceof Error ? error.message : error);
          }
        }
        const span = process.env.ENGINE_BLOCK_SPAN ? BigInt(process.env.ENGINE_BLOCK_SPAN) : undefined;
        const result = await runTick({ client, wallet: execute ? wallet : null, execute, addresses, state, file, span });
        state = result.state;
        block = Number(await client.getBlockNumber());
        latencyMs = Date.now() - started;
        api.notify();
        if (result.actions.length > 0) {
          console.log(`Tick ${state.cursor}: ${result.actions.length} planned, ${result.sent} sent.`);
        }
      });
    } catch (error) {
      console.error(error instanceof Error ? error.message : error);
    }
    await new Promise((resolve) => setTimeout(resolve, interval));
  }
}

const entry = process.argv[1] ?? "";
if (entry.endsWith("index.ts") || entry.endsWith("index.js")) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
