import { describe, expect, it } from "vitest";
import { startApi } from "../src/api.js";
import { emptyState, type Address } from "../src/loop.js";
import { snapshotOf } from "../src/snapshot.js";

const WAD = 10n ** 18n;
const HOLDER = "0x0000000000000000000000000000000000000ada" as Address;
const WALLET = "0x0000000000000000000000000000000000000e01" as Address;
const TOKEN = "0x000000000000000000000000000000000000c01n" as Address;

describe("engine api", () => {
  it("serves a snapshot and an event stream", async () => {
    const state = emptyState();
    const api = await startApi(0, () => snapshotOf(state, 1_763_000_000, 10, 12));
    const health = await fetch(`http://127.0.0.1:${api.port}/health`);
    expect(health.ok).toBe(true);
    const body = (await fetch(`http://127.0.0.1:${api.port}/api/state`).then((response) => response.json())) as {
      mode: string;
    };
    expect(body.mode).toBe("live");
    await api.close();
  });

  it("shows the holder $MIMQ dollar value and each position's HYPE value", () => {
    const state = emptyState();
    state.echoes = [
      {
        holder: HOLDER,
        wallet: WALLET,
        alive: true,
        everSpawned: true,
        spawnedAt: 1_700_000_000,
        echoBalance: 10n * WAD,
        hypeBalance: 1n * WAD,
        echoValueUsd: (200n * WAD + 2n * 10n ** 17n).toString(),
        positions: { [TOKEN]: (94_075n * WAD).toString() },
        positionHype: { [TOKEN]: (31n * 10n ** 17n).toString() },
        copied: [TOKEN],
        symbolByToken: { [TOKEN]: "KELP" },
      },
    ];
    const snap = snapshotOf(state, 1_763_000_000, 10, 12);
    expect(snap.echoes[0]?.echoValueUsd).toBe("$200.20");
    expect(snap.echoes[0]?.positions[0]?.symbol).toBe("KELP");
    expect(snap.echoes[0]?.positions[0]?.valueHype).toBe("3.1000 ETH");
    expect(snap.echoes[0]?.positions[0]?.valueHype).not.toBe("KELP");
    expect(snap.chainId).toBe(763373);
    expect(snap.nativeSymbol).toBe("ETH");
    expect(snap.chainName).toBe("Ink Sepolia");
    expect(snap.scorecard.livingCount).toBe(1);
    expect(snap.scorecard.deadCount).toBe(0);
    expect(snap.scorecard.avgLivingBalance).toBe(1);
    expect(snap.echoes[0]?.hypeBalance).toBe("1.0000 ETH");
    expect(snap.echoes[0]?.heldBalance).toBe("1.0000 ETH");
    expect(snap.echoes[0]?.pendingFees).toBe("0.0000 ETH");
  });

  it("shows each Mimiq wallet ETH plus claimable distributor rewards on the card balance", () => {
    const state = emptyState();
    state.echoes = [
      {
        holder: HOLDER,
        wallet: WALLET,
        alive: true,
        everSpawned: true,
        spawnedAt: 1_700_000_000,
        echoBalance: 10n * WAD,
        hypeBalance: 4_980_000_000_000_000n, // 0.00498 ETH
        echoValueUsd: "0",
        positions: {},
        positionHype: {},
        pendingFees: 1_200_000_000_000_000n.toString(), // 0.0012 ETH
        copied: [],
        symbolByToken: {},
      },
    ];
    const snap = snapshotOf(state, 1_763_000_000, 10, 12);
    expect(snap.echoes[0]?.nativeBalance).toBe("0.0050 ETH");
    expect(snap.echoes[0]?.pendingFees).toBe("0.0012 ETH");
    expect(snap.echoes[0]?.heldBalance).toBe("0.0062 ETH");
  });

  it("formats a zero Mimiq wallet balance as 0.0000 ETH", () => {
    const state = emptyState();
    state.echoes = [
      {
        holder: HOLDER,
        wallet: WALLET,
        alive: true,
        everSpawned: true,
        spawnedAt: 1_700_000_000,
        echoBalance: 0n,
        hypeBalance: 0n,
        echoValueUsd: "0",
        positions: {},
        positionHype: {},
        copied: [],
        symbolByToken: {},
      },
    ];
    const snap = snapshotOf(state, 1_763_000_000, 10, 12);
    expect(snap.echoes[0]?.hypeBalance).toBe("0.0000 ETH");
    expect(snap.echoes[0]?.heldBalance).toBe("0.0000 ETH");
  });

  it("exports zero survival counters when no Mimiq has activated", () => {
    const snap = snapshotOf(emptyState(), 1_763_000_000, 10, 12);
    expect(snap.scorecard.livingCount).toBe(0);
    expect(snap.scorecard.deadCount).toBe(0);
    expect(snap.scorecard.totalRecycledNative).toBe(0);
    expect(snap.scorecard.totalFeesCollected).toBe(0);
    expect(snap.scorecard.treasuryBalance).toBe(0);
    expect(snap.scorecard.avgLivingBalance).toBe(0);
    expect(snap.stats.livingCount).toBe(0);
    expect(snap.echoes).toEqual([]);
  });
});
