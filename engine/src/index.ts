import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { createPublicClient, http, parseAbiItem, type Address } from "viem";
import { assertTestnet, DEFAULTS, TESTNET_CHAIN_ID } from "./config.js";
import { detectHolderTrades, type TokenTransfer } from "./detect.js";
import { isLogCapError } from "./logs.js";
import { getLogsChunked } from "./logs.js";

const transferEvent = parseAbiItem("event Transfer(address indexed from, address indexed to, uint256 value)");

type EngineEnv = {
  chainId: number;
  rpcUrl: string;
  bay?: Address;
  router?: Address;
  venue?: Address;
  echoToken?: Address;
  execute: boolean;
  operatorKeySet: boolean;
};

function readEnv(): EngineEnv {
  const chainId = Number(process.env.CHAIN_ID ?? DEFAULTS.chainId);
  assertTestnet(chainId);
  return {
    chainId,
    rpcUrl: process.env.ELYSIM_RPC_URL ?? DEFAULTS.rpcUrl,
    bay: process.env.ECHO_BAY as Address | undefined,
    router: process.env.ECHO_ROUTER as Address | undefined,
    venue: process.env.ECHO_VENUE as Address | undefined,
    echoToken: process.env.ECHO_TOKEN as Address | undefined,
    execute: process.env.ENGINE_EXECUTE === "1",
    operatorKeySet: Boolean(process.env.OPERATOR_PRIVATE_KEY),
  };
}

/**
 * One poll of Transfer logs. The public websocket on this chain returns 401,
 * so this uses HTTP eth_getLogs and splits any range the node caps.
 * No transaction is sent from this function.
 */
export async function pollTransfers(env: EngineEnv, fromBlock: bigint, toBlock: bigint) {
  if (!env.echoToken || !env.router || !env.venue) {
    throw new Error("Set ECHO_TOKEN, ECHO_ROUTER, and ECHO_VENUE from the testnet deploy before polling.");
  }
  const client = createPublicClient({ transport: http(env.rpcUrl) });
  const chainId = await client.getChainId();
  assertTestnet(chainId);

  const logs = await getLogsChunked(async (from, to) => {
    try {
      const page = await client.getLogs({
        address: env.echoToken,
        event: transferEvent,
        fromBlock: BigInt(from),
        toBlock: BigInt(to),
      });
      return { logs: page, capped: page.length >= 10_000 };
    } catch (error) {
      if (isLogCapError(error) && from < to) return { logs: [], capped: true };
      throw error;
    }
  }, Number(fromBlock), Number(toBlock));

  const transfers: TokenTransfer[] = logs.map((log) => {
    const row = log as { args: { from: string; to: string; value: bigint }; address: string };
    return { token: row.address, from: row.args.from, to: row.args.to, amount: row.args.value };
  });
  return detectHolderTrades({
    txFrom: env.router,
    router: env.router,
    venue: env.venue,
    transfers,
    swapTokens: [env.echoToken],
    tracked: [],
  });
}

async function main() {
  const env = readEnv();
  console.log(`Echoes engine. Chain ${env.chainId} (Elysium testnet).`);
  console.log(`Gas cap ${Number(DEFAULTS.gasFeeBps) / 100}% of fees. Winner share parameter ${DEFAULTS.winnerShareBps / 100}% of treasury.`);
  if (env.chainId !== TESTNET_CHAIN_ID) return;

  if (!env.bay || !env.router || !env.venue || !env.echoToken) {
    console.log("No testnet deployment addresses in the environment, so this process will not poll or send anything.");
    console.log("After a testnet deploy, set ECHO_BAY, ECHO_ROUTER, ECHO_VENUE, and ECHO_TOKEN.");
    return;
  }
  if (env.execute && !env.operatorKeySet) {
    console.log("ENGINE_EXECUTE=1 but OPERATOR_PRIVATE_KEY is missing. Staying in watch-only mode. No transaction will be sent.");
  }
  if (env.execute && env.operatorKeySet) {
    console.log("Execute mode is on. Transactions stay on chain 99801. Mainnet is refused before any send.");
  } else {
    console.log("Watch-only. Decisions are recorded. No transaction will be sent.");
  }

  const client = createPublicClient({ transport: http(env.rpcUrl) });
  const chainId = await client.getChainId();
  assertTestnet(chainId);
  const latest = await client.getBlockNumber();
  const trades = await pollTransfers(env, latest > 20n ? latest - 20n : 0n, latest);
  const outDir = path.resolve("data");
  await mkdir(outDir, { recursive: true });
  const snapshot = {
    chainId,
    watchedAt: new Date().toISOString(),
    from: (latest > 20n ? latest - 20n : 0n).toString(),
    to: latest.toString(),
    trades,
    note: "Holder list is empty until the engine has seen spawned Echoes. This tick only proves the log path.",
  };
  await writeFile(path.join(outDir, "last-poll.json"), JSON.stringify(snapshot, null, 2));
  console.log(`Wrote data/last-poll.json with ${trades.length} holder trades in the last 20 blocks.`);
}

const entry = process.argv[1] ?? "";
if (entry.endsWith("index.ts") || entry.endsWith("index.js")) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
