import { describe, expect, it } from "vitest";
import { emptyState } from "../src/loop.js";
import { claimedFeesWei, snapshotOf } from "../src/snapshot.js";

const WAD = 10n ** 18n;

describe("token fee treasury snapshot", () => {
  it("counts unclaimed escrow fees when nothing has been claimed yet", () => {
    const state = emptyState();
    state.unclaimedFees = (234n * 10n ** 14n).toString(); // 0.0234 ETH
    state.feeEscrowAddress = "0x1111111111111111111111111111111111111111";
    const snap = snapshotOf(state, 1_763_000_000, 10, 12);
    expect(claimedFeesWei(state)).toBe(0n);
    expect(snap.stats.claimedFeesEth).toBe(0);
    expect(snap.stats.unclaimedFeesEth).toBeCloseTo(0.0234, 6);
    expect(snap.stats.totalTokenFeesEth).toBeCloseTo(0.0234, 6);
    expect(snap.stats.unclaimedFeesLabel).toBe("0.0234 ETH");
    expect(snap.stats.claimedFeesUsd).toBeNull();
    expect(snap.stats.unclaimedFeesUsd).toBeNull();
    expect(snap.stats.totalTokenFeesUsd).toBeNull();
    expect(snap.stats.feeEscrowAddress).toBe("0x1111111111111111111111111111111111111111");
  });

  it("adds claimed and unclaimed fees and prices them when ETH/USD is live", () => {
    const state = emptyState();
    state.fees = (2n * WAD).toString();
    state.treasuryBalance = (1n * WAD).toString();
    state.echoLiability = (5n * 10n ** 17n).toString();
    state.unclaimedFees = (1n * WAD).toString();
    state.ethUsd = 3000;
    const snap = snapshotOf(state, 1_763_000_000, 10, 12);
    expect(snap.stats.claimedFeesEth).toBe(2);
    expect(snap.stats.unclaimedFeesEth).toBe(1);
    expect(snap.stats.totalTokenFeesEth).toBe(3);
    expect(snap.stats.claimedFeesUsd).toBe(6000);
    expect(snap.stats.unclaimedFeesUsd).toBe(3000);
    expect(snap.stats.totalTokenFeesUsd).toBe(9000);
  });

  it("uses treasury plus living liability when that is larger than recorded deposits", () => {
    const state = emptyState();
    state.fees = (1n * WAD).toString();
    state.treasuryBalance = (1n * WAD).toString();
    state.echoLiability = (1n * WAD).toString();
    expect(claimedFeesWei(state)).toBe(2n * WAD);
  });
});
