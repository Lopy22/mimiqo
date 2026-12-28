import { describe, expect, it } from "vitest";
import { encodeAbiParameters, encodeEventTopics, getAddress, zeroAddress, type Address, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import {
  MISSING_WALLET_MESSAGE,
  GENERIC_ACTIVATE_MESSAGE,
  plainActivateError,
} from "../src/activate.js";
import { createActivateChain, spawnedEvent, walletFromSpawnLogs } from "../src/activate-chain.js";
import { createMutex } from "../src/mutex.js";
import type { Addresses } from "../src/addresses.js";

const HOLDER = getAddress("0x1111111111111111111111111111111111111111");
const OTHER = getAddress("0x2222222222222222222222222222222222222222");
const MIMIQ = getAddress("0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa");
const BAY = getAddress("0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb");
const TX = "0xcccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc" as Hex;
const KEY = "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d" as Hex;

function spawnLog(holder: Address, wallet: Address, bay = BAY) {
  const topics = encodeEventTopics({
    abi: [spawnedEvent],
    eventName: "Spawned",
    args: { holder, tokenId: 1n, wallet },
  });
  const data = encodeAbiParameters([{ type: "uint256" }], [50n * 10n ** 18n]);
  return { address: bay, data, topics: topics as [Hex, ...Hex[]] };
}

function addresses(): Addresses {
  return {
    bay: BAY,
    router: BAY,
    venue: BAY,
    echoToken: BAY,
    distributor: BAY,
    memes: {},
    supportedTokens: [],
  };
}

describe("spawned wallet resolution", () => {
  it("decodes the Mimiq wallet from receipt logs even when walletOf is still zero", async () => {
    let reads = 0;
    const account = privateKeyToAccount(KEY);
    const chain = createActivateChain({
      addresses: addresses(),
      mutex: createMutex(),
      refresh: async () => undefined,
      walletReadDelayMs: 1,
      wallet: {
        account,
        chain: null,
        writeContract: async () => TX,
      } as never,
      client: {
        waitForTransactionReceipt: async () => ({
          status: "success",
          blockNumber: 100n,
          logs: [spawnLog(HOLDER, MIMIQ)],
        }),
        readContract: async () => {
          reads += 1;
          return zeroAddress;
        },
      } as never,
    });

    const sent = await chain.sendActivateFor(HOLDER);
    expect(sent).toEqual({ txHash: TX, mimiqWallet: MIMIQ });
    expect(reads).toBe(0);
  });

  it("retries walletOf when the receipt has no matching Spawned log", async () => {
    let reads = 0;
    const account = privateKeyToAccount(KEY);
    const chain = createActivateChain({
      addresses: addresses(),
      mutex: createMutex(),
      refresh: async () => undefined,
      walletReadDelayMs: 1,
      wallet: {
        account,
        chain: null,
        writeContract: async () => TX,
      } as never,
      client: {
        waitForTransactionReceipt: async () => ({
          status: "success",
          blockNumber: 100n,
          logs: [spawnLog(OTHER, MIMIQ)],
        }),
        readContract: async (args: { blockNumber?: bigint }) => {
          reads += 1;
          if (reads < 3) return zeroAddress;
          expect(args.blockNumber === 100n || args.blockNumber === undefined).toBe(true);
          return MIMIQ;
        },
      } as never,
    });

    const sent = await chain.sendActivateFor(HOLDER);
    expect(sent.mimiqWallet).toBe(MIMIQ);
    expect(reads).toBeGreaterThanOrEqual(3);
  });

  it("ignores Spawned logs from another contract or holder", () => {
    expect(walletFromSpawnLogs([spawnLog(HOLDER, MIMIQ, OTHER)], BAY, HOLDER)).toBeNull();
    expect(walletFromSpawnLogs([spawnLog(OTHER, MIMIQ)], BAY, HOLDER)).toBeNull();
    expect(walletFromSpawnLogs([spawnLog(HOLDER, MIMIQ)], `0x${BAY.slice(2).toUpperCase()}`, `0x${HOLDER.slice(2).toUpperCase()}`)).toBe(MIMIQ);
  });

  it("explains a confirmed activation whose wallet read lagged", () => {
    expect(plainActivateError(new Error("activate missing wallet"))).toBe(MISSING_WALLET_MESSAGE);
    expect(plainActivateError(new Error("activate missing wallet"))).not.toBe(GENERIC_ACTIVATE_MESSAGE);
    expect(plainActivateError(new Error("activate missing wallet"))).not.toMatch(/\$50/);
  });
});
