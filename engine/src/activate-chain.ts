import {
  decodeEventLog,
  parseAbiItem,
  type Address,
  type Hex,
  type PublicClient,
  type WalletClient,
  zeroAddress,
} from "viem";
import type { Addresses } from "./addresses.js";
import type { ActivateChain } from "./activate.js";
import type { Mutex } from "./mutex.js";

const bayActivateAbi = [
  { type: "function", name: "walletOf", stateMutability: "view", inputs: [{ name: "holder", type: "address" }], outputs: [{ type: "address" }] },
  { type: "function", name: "activateFor", stateMutability: "nonpayable", inputs: [{ name: "holder", type: "address" }], outputs: [{ type: "address" }] },
] as const;

export const spawnedEvent = parseAbiItem(
  "event Spawned(address indexed holder, uint256 indexed tokenId, address indexed wallet, uint256 valueUsd)",
);

const WALLET_READ_ATTEMPTS = 5;
const WALLET_READ_DELAY_MS = 400;

type ReceiptLog = {
  address: string;
  data: Hex;
  topics: [] | [signature: Hex, ...args: Hex[]];
};

export function walletFromSpawnLogs(logs: ReceiptLog[], bay: string, holder: string): Address | null {
  const bayKey = bay.toLowerCase();
  const holderKey = holder.toLowerCase();
  for (const log of logs) {
    if (log.address.toLowerCase() !== bayKey) continue;
    try {
      const decoded = decodeEventLog({ abi: [spawnedEvent], data: log.data, topics: log.topics });
      if (decoded.eventName !== "Spawned") continue;
      if (decoded.args.holder.toLowerCase() !== holderKey) continue;
      if (!decoded.args.wallet || decoded.args.wallet === zeroAddress) continue;
      return decoded.args.wallet;
    } catch {
      /* not a Spawned log */
    }
  }
  return null;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function readWalletOf(
  client: PublicClient,
  bay: Address,
  holder: Address,
  blockNumber?: bigint,
): Promise<Address> {
  return client.readContract({
    address: bay,
    abi: bayActivateAbi,
    functionName: "walletOf",
    args: [holder],
    ...(blockNumber === undefined ? {} : { blockNumber }),
  });
}

export async function resolveSpawnedWallet(input: {
  client: PublicClient;
  bay: Address;
  holder: Address;
  logs: ReceiptLog[];
  blockNumber: bigint;
  delayMs?: number;
}): Promise<Address> {
  const fromLogs = walletFromSpawnLogs(input.logs, input.bay, input.holder);
  if (fromLogs) return fromLogs;

  const delayMs = input.delayMs ?? WALLET_READ_DELAY_MS;
  for (let attempt = 0; attempt < WALLET_READ_ATTEMPTS; attempt += 1) {
    if (attempt > 0) await sleep(delayMs);
    try {
      const pinned = await readWalletOf(input.client, input.bay, input.holder, input.blockNumber);
      if (pinned && pinned !== zeroAddress) return pinned;
    } catch {
      /* a lagging node can reject a block it has not indexed yet */
    }
    if (attempt > 0) {
      try {
        const latest = await readWalletOf(input.client, input.bay, input.holder);
        if (latest && latest !== zeroAddress) return latest;
      } catch {
        /* retry */
      }
    }
  }
  throw new Error("activate missing wallet");
}

export function createActivateChain(input: {
  client: PublicClient;
  wallet: WalletClient | null;
  addresses: Addresses;
  refresh: () => Promise<void>;
  mutex: Mutex;
  walletReadDelayMs?: number;
}): ActivateChain {
  return {
    async walletOf(holder) {
      return input.client.readContract({
        address: input.addresses.bay,
        abi: bayActivateAbi,
        functionName: "walletOf",
        args: [holder],
      });
    },
    async simulateActivateFor(holder) {
      const account = input.wallet?.account;
      if (!account) throw new Error("operator");
      await input.client.simulateContract({
        account,
        address: input.addresses.bay,
        abi: bayActivateAbi,
        functionName: "activateFor",
        args: [holder],
      });
    },
    async sendActivateFor(holder) {
      const wallet = input.wallet;
      const account = wallet?.account;
      if (!wallet || !account) throw new Error("operator");
      return input.mutex.runExclusive(async () => {
        const hash = await wallet.writeContract({
          account,
          chain: wallet.chain,
          address: input.addresses.bay,
          abi: bayActivateAbi,
          functionName: "activateFor",
          args: [holder],
        });
        const receipt = await input.client.waitForTransactionReceipt({ hash, confirmations: 1, timeout: 90_000 });
        if (receipt.status !== "success") throw new Error("activate reverted");
        const mimiqWallet = await resolveSpawnedWallet({
          client: input.client,
          bay: input.addresses.bay,
          holder,
          logs: receipt.logs,
          blockNumber: receipt.blockNumber,
          delayMs: input.walletReadDelayMs,
        });
        return { txHash: hash, mimiqWallet };
      });
    },
    refresh: () => input.mutex.runExclusive(input.refresh),
  };
}

export type { Address };
