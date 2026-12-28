import { describe, expect, it } from "vitest";
import { claimDustWei, gasWeiPerAction, profileById } from "../src/chain.js";
import { formatCardHype, formatHype } from "../src/format.js";
import { emptyLedger, noteFees, trySpendGas } from "../src/gas.js";
import { applyStep, emptyState, type Address, type EchoState } from "../src/loop.js";
import { sizeBuy } from "../src/sizing.js";

const WAD = 10n ** 18n;
const HOLDER = "0x0000000000000000000000000000000000000ada" as Address;
const WALLET = "0x0000000000000000000000000000000000000e01" as Address;

function echo(over: Partial<EchoState> = {}): EchoState {
  return {
    holder: HOLDER,
    wallet: WALLET,
    alive: true,
    everSpawned: true,
    spawnedAt: 1_700_000_000,
    echoBalance: 10n * WAD,
    hypeBalance: 0n,
    echoValueUsd: (200n * WAD).toString(),
    positions: {},
    positionHype: {},
    copied: [],
    symbolByToken: {},
    pendingFees: "0",
    ...over,
  };
}

describe("Ink gas cap", () => {
  it("lets a 0.0000005 ETH Ink action through a 5% cap that 0.0002 ETH would trip", () => {
    const ink = profileById("ink-sepolia");
    const inkGas = gasWeiPerAction(ink, {});
    expect(inkGas).toBe(500_000_000_000n);

    const fees = 10_000_000_000_000n; // 0.00001 ETH collected; 5% is 0.0000005 ETH
    const ledger = noteFees(emptyLedger(), fees);
    expect(trySpendGas(ledger, 200_000_000_000_000n, 500n).ok).toBe(false);
    expect(trySpendGas(ledger, inkGas, 500n).ok).toBe(true);
  });
});

describe("living Mimiq auto-claim", () => {
  it("plans a claim for a living Mimiq whose pending distributor share is above dust", () => {
    const state = emptyState();
    state.echoes = [echo({ pendingFees: "2000000000000" })];
    state.fees = "100000000000000";
    const ink = profileById("ink-sepolia");
    const result = applyStep(state, {
      now: 1_763_000_000,
      block: 10n,
      spawned: [],
      killed: [],
      trades: [],
      echoMoves: [],
      priceChecks: [],
      markets: {},
      hypeUsdWad: 3_000n * WAD,
      quoteBuy: () => 0n,
      quoteSell: () => 0n,
      feesDeposited: 0n,
      gasPerAction: gasWeiPerAction(ink, {}),
      config: { claimDustWei: claimDustWei(ink, {}), nativeSymbol: "ETH" },
    });
    expect(result.actions).toEqual([{ type: "claim", holder: HOLDER }]);
    expect(result.state.events[0]?.kind).toBe("claim");
    expect(result.state.events[0]?.reason).toContain("ETH");
  });

  it("does not claim dust at or below the profile threshold", () => {
    const state = emptyState();
    state.echoes = [echo({ pendingFees: "1000000000000" })];
    state.fees = "100000000000000";
    const ink = profileById("ink-sepolia");
    const result = applyStep(state, {
      now: 1_763_000_000,
      block: 10n,
      spawned: [],
      killed: [],
      trades: [],
      echoMoves: [],
      priceChecks: [],
      markets: {},
      hypeUsdWad: 3_000n * WAD,
      quoteBuy: () => 0n,
      quoteSell: () => 0n,
      feesDeposited: 0n,
      gasPerAction: gasWeiPerAction(ink, {}),
      config: { claimDustWei: claimDustWei(ink, {}), nativeSymbol: "ETH" },
    });
    expect(result.actions).toEqual([]);
  });
});

describe("small ETH formatting and min-buy messages", () => {
  it("keeps small non-zero native amounts visible instead of rounding to 0.0000", () => {
    expect(formatHype(89_000_000_000_000n)).toBe("0.000089");
    expect(formatHype(0n)).toBe("0.0000");
    expect(formatHype(WAD)).toBe("1.0000");
    expect(formatCardHype(0n)).toBe("0.0000");
    expect(formatCardHype(4_980_000_000_000_000n)).toBe("0.0050");
    expect(formatCardHype(5n * 10n ** 15n)).toBe("0.0050");
  });

  it("uses the profile minimum in skip reasons", () => {
    const sized = sizeBuy({
      echoHypeBalance: 10n ** 13n,
      copyBps: 2_000n,
      hypeUsdWad: 3_000n * WAD,
      minBuyUsdWad: 5n * 10n ** 16n,
      liquidityHype: 10n ** 15n,
      maxLiquidityBps: 200n,
      nativeSymbol: "ETH",
    });
    expect(sized.ok).toBe(false);
    if (!sized.ok) {
      expect(sized.reason).toContain("$0.05");
      expect(sized.reason).not.toContain("$1");
    }
  });
});
