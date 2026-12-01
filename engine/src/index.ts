import path from "node:path";
import { loadAddresses } from "./addresses.js";
import { startApi } from "./api.js";
import { assertTestnet, DEFAULTS, TESTNET_CHAIN_ID } from "./config.js";
import { loadState } from "./store.js";
import { publicClient, runTick, walletFromEnv } from "./service.js";
import { snapshotOf } from "./snapshot.js";

function loadDotEnv() {
  // Keys stay in the environment. This process never prints them.
}

async function main() {
  loadDotEnv();
  const chainId = Number(process.env.CHAIN_ID ?? TESTNET_CHAIN_ID);
  assertTestnet(chainId);
  const execute = process.env.ENGINE_EXECUTE === "1";
  const addresses = loadAddresses();
  const rpcUrl = process.env.ELYSIM_RPC_URL ?? DEFAULTS.rpcUrl;
  const file = process.env.ENGINE_STATE_FILE ?? path.resolve("engine/data/state.json");
  const port = Number(process.env.ENGINE_PORT ?? 8787);
  let state = await loadState(file);
  const client = publicClient(rpcUrl);
  const liveChain = await client.getChainId();
  assertTestnet(liveChain);
  if (execute && !process.env.OPERATOR_PRIVATE_KEY) {
    throw new Error("ENGINE_EXECUTE=1 requires OPERATOR_PRIVATE_KEY. It must be a different key from the deployer. No transaction was sent.");
  }
  const wallet = execute ? walletFromEnv() : null;
  let block: number | null = null;
  let latencyMs: number | null = null;
  const api = await startApi(port, () => snapshotOf(state, Math.floor(Date.now() / 1000), block, latencyMs));
  console.log(`Echoes engine listening on :${port}. Chain ${liveChain}. ${execute ? "Sending with the operator key." : "Watch-only. No transactions will be sent."}`);
  const interval = Number(process.env.POLL_INTERVAL_MS ?? DEFAULTS.pollIntervalMs);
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
      const result = await runTick({ client, wallet, execute, addresses, state, file });
      state = result.state;
      block = Number(await client.getBlockNumber());
      latencyMs = Date.now() - started;
      api.notify();
      if (result.actions.length > 0) {
        console.log(`Tick ${state.cursor}: ${result.actions.length} planned, ${result.sent} sent.`);
      }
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
