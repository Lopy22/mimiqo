import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { encodeAbiParameters, encodeEventTopics, type Address, type Hex, type PublicClient } from "viem";
import type { Addresses } from "../src/addresses.js";
import { emptyState, type EchoState } from "../src/loop.js";
import { runTick } from "../src/service.js";

const WAD = 10n ** 18n;
const CHECKSUM_MIMIQ = "0xab0c6B7bE112eB3ede5C4a6586b1361af8945108" as Address;
const HOLDER_A = "0xcd7aeab534dcef0db6c1949d4448fc120fbf0d02" as Address;
const HOLDER_B = "0x150995869713ac761c9176394822f6e2b7b529fa" as Address;
const WALLET_A = "0x0000000000000000000000000000000000000e01" as Address;
const BAY = "0x0000000000000000000000000000000000000ba1" as Address;
const ROUTER = "0x0000000000000000000000000000000000000b02" as Address;
const VENUE = "0x0000000000000000000000000000000000000b03" as Address;
const DISTRIBUTOR = "0x0000000000000000000000000000000000000b04" as Address;
const ZERO = "0x0000000000000000000000000000000000000000";

function echo(holder: Address, over: Partial<EchoState> = {}): EchoState {
  return {
    holder,
    wallet: WALLET_A,
    alive: true,
    everSpawned: true,
    spawnedAt: 1_700_000_000,
    echoBalance: 10n * WAD,
    hypeBalance: 1n * WAD,
    echoValueUsd: (200n * WAD).toString(),
    positions: {},
    positionHype: {},
    copied: [],
    symbolByToken: {},
    pendingFees: "0",
    ...over,
  };
}

function addresses(echoToken: Address = CHECKSUM_MIMIQ): Addresses {
  return {
    bay: BAY,
    router: ROUTER,
    venue: VENUE,
    echoToken,
    distributor: DISTRIBUTOR,
    memes: {},
    supportedTokens: [],
  };
}

function transferLog(token: string, from: string, to: string, amount: bigint) {
  const topics = encodeEventTopics({
    abi: [{ type: "event", name: "Transfer", inputs: [
      { name: "from", type: "address", indexed: true },
      { name: "to", type: "address", indexed: true },
      { name: "value", type: "uint256", indexed: false },
    ] }],
    eventName: "Transfer",
    args: { from: from as Address, to: to as Address },
  });
  return {
    address: token,
    topics: topics as [Hex, ...Hex[]],
    data: encodeAbiParameters([{ type: "uint256" }], [amount]),
    transactionHash: "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
    blockNumber: 11n,
  };
}

function mockClient(input: {
  holder: Address;
  balance: bigint;
  valueUsd: bigint;
  logs?: ReturnType<typeof transferLog>[];
}): PublicClient {
  return {
    getChainId: async () => 763373,
    getBlockNumber: async () => 12n,
    getLogs: async () => input.logs ?? [],
    getBalance: async () => 1n * WAD,
    getGasPrice: async () => 1n,
    readContract: async ({ address, functionName, args }: { address: string; functionName: string; args?: unknown[] }) => {
      if (functionName === "balanceOf") {
        const account = String(args?.[0] ?? "").toLowerCase();
        if (address.toLowerCase() === CHECKSUM_MIMIQ.toLowerCase() && account === input.holder) return input.balance;
        return 0n;
      }
      if (functionName === "holderValueUsd") return input.valueUsd;
      if (functionName === "pending") return 0n;
      if (functionName === "treasuryBalance" || functionName === "echoLiability") return 0n;
      throw new Error(`unexpected ${functionName}`);
    },
  } as unknown as PublicClient;
}

async function tick(state: ReturnType<typeof emptyState>, client: PublicClient, echoToken: Address = CHECKSUM_MIMIQ) {
  const dir = await mkdtemp(path.join(tmpdir(), "mimiqo-death-"));
  return runTick({
    client,
    wallet: null,
    execute: false,
    addresses: addresses(echoToken),
    state,
    file: path.join(dir, "state.json"),
    span: 20n,
  });
}

describe("Mimiq death detection", () => {
  it("kills a holder who sold $MIMIQ below $10 even when the token address is checksummed", async () => {
    const state = emptyState();
    state.cursor = "10";
    state.fees = (10n * WAD).toString();
    state.echoes = [echo(HOLDER_A)];
    const result = await tick(
      state,
      mockClient({
        holder: HOLDER_A,
        balance: 0n,
        valueUsd: 0n,
        logs: [transferLog(CHECKSUM_MIMIQ.toLowerCase(), HOLDER_A, ZERO, 10n * WAD)],
      }),
    );
    expect(result.state.echoes[0]?.alive).toBe(false);
    expect(result.actions.some((action) => action.type === "kill" && action.holder === HOLDER_A)).toBe(true);
    expect(result.state.events.some((event) => event.kind === "death" && event.holder === HOLDER_A)).toBe(true);
  });

  it("kills a living Mimiq that is already stuck at a zero $MIMIQ balance", async () => {
    const state = emptyState();
    state.cursor = "10";
    state.fees = (10n * WAD).toString();
    state.echoes = [echo(HOLDER_B, { echoBalance: 0n, echoValueUsd: "0" })];
    const result = await tick(
      state,
      mockClient({
        holder: HOLDER_B,
        balance: 0n,
        valueUsd: 0n,
      }),
    );
    expect(result.state.echoes[0]?.alive).toBe(false);
    expect(result.actions.some((action) => action.type === "kill" && action.holder === HOLDER_B)).toBe(true);
  });

  it("does not kill a living Mimiq when only the $MIMIQ price fell under $10", async () => {
    const state = emptyState();
    state.cursor = "10";
    state.fees = (10n * WAD).toString();
    state.echoes = [echo(HOLDER_A, { echoBalance: 10n * WAD, echoValueUsd: (200n * WAD).toString() })];
    const result = await tick(
      state,
      mockClient({
        holder: HOLDER_A,
        balance: 10n * WAD,
        valueUsd: 4n * WAD,
      }),
    );
    expect(result.state.echoes[0]?.alive).toBe(true);
    expect(result.actions.some((action) => action.type === "kill")).toBe(false);
    expect(result.state.events.some((event) => event.kind === "death")).toBe(false);
  });
});
