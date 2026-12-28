import { describe, expect, it } from "vitest";
import { applyStep, emptyState, type Address, type EchoState, type MarketView } from "../src/loop.js";
import { tradesInRange } from "../src/observations.js";

const WAD = 10n ** 18n;
const HOLDER = "0x0000000000000000000000000000000000000ada" as Address;
const WALLET = "0x0000000000000000000000000000000000000e01" as Address;
const TOKEN = "0x000000000000000000000000000000000000c01n" as Address;
const CREATOR = "0x0000000000000000000000000000000000000c0e" as Address;

function echo(over: Partial<EchoState> = {}): EchoState {
  return {
    holder: HOLDER,
    wallet: WALLET,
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
    ...over,
  };
}

function market(over: Partial<MarketView> = {}): MarketView {
  return {
    token: TOKEN,
    symbol: "KELP",
    creator: CREATOR,
    createdAt: 1_000,
    liquidityHype: 100n * WAD,
    buyFeeBps: 100,
    normalFeeBps: 100,
    ...over,
  };
}

function base() {
  const state = emptyState();
  state.echoes = [echo()];
  state.fees = (10n * WAD).toString();
  return state;
}

const day = 1_763_000_000;

describe("engine loop", () => {
  it("copies a buy through the router when the guardrails pass", () => {
    const { actions, state } = applyStep(base(), {
      now: day,
      block: 10n,
      spawned: [],
      killed: [],
      trades: [{ id: "t1", holder: HOLDER, token: TOKEN, side: "buy", tokenAmount: 5n * WAD, ownerBalanceBefore: 0n, at: day }],
      echoMoves: [],
      priceChecks: [],
      markets: { [TOKEN]: market() },
      hypeUsdWad: 20n * WAD,
      quoteBuy: () => 4n * WAD,
      quoteSell: () => 1n * WAD,
      feesDeposited: 0n,
      gasPerAction: 1n,
    });
    expect(actions.map((action) => action.type)).toEqual(["copy_buy"]);
    if (actions[0]?.type === "copy_buy") {
      expect(actions[0].hypeIn).toBe(WAD / 5n);
      expect(actions[0].wallet).toBe(WALLET);
      expect(actions[0].minOut).toBe((4n * WAD * 9900n) / 10_000n);
    }
    expect(state.echoes[0]?.copied).toContain(TOKEN);
    expect(state.events[0]?.kind).toBe("copy_buy");
  });

  it("skips a young coin, a creator coin, and a second buy of the same coin", () => {
    const young = applyStep(base(), input({ at: 1_200, createdAt: 1_000 }));
    expect(young.actions).toHaveLength(0);
    expect(young.state.events[0]?.reason).toContain("5 minutes");

    const own = applyStep(base(), input({ creator: HOLDER }));
    expect(own.state.events[0]?.reason).toContain("holder created");

    const again = applyStep(base(), input());
    again.state.echoes[0]!.copied = [TOKEN];
    const second = applyStep(again.state, input({ id: "t2" }));
    expect(second.state.events[0]?.reason).toContain("already bought");
  });

  it("sells the same share of the Mimiq bag", () => {
    const state = base();
    state.echoes[0]!.positions[TOKEN] = (80n).toString();
    const { actions } = applyStep(state, input({
      side: "sell",
      tokenAmount: 250n,
      ownerBalanceBefore: 1_000n,
    }));
    const sell = actions.find((action) => action.type === "copy_sell");
    expect(sell && sell.type === "copy_sell" ? sell.tokenIn : 0n).toBe(20n);
    expect(actions.some((action) => action.type === "approve")).toBe(true);
  });

  it("kills only after the holder moves $MIMQ under $10, then claims and recycles", () => {
    const state = base();
    state.echoes[0]!.positions[TOKEN] = WAD.toString();
    const died = applyStep(state, {
      ...input(),
      trades: [],
      echoMoves: [{ id: "m1", holder: HOLDER, balanceBefore: 10n * WAD, balanceAfter: WAD, valueUsdAfter: 9n * WAD }],
    });
    expect(died.actions.map((action) => action.type)).toEqual(["approve", "copy_sell", "kill"]);
    expect(died.state.echoes[0]?.alive).toBe(false);

    const price = applyStep(base(), {
      ...input(),
      trades: [],
      priceChecks: [{ holder: HOLDER, balance: 10n * WAD, valueUsd: 4n * WAD }],
    });
    expect(price.actions).toHaveLength(0);
    expect(price.state.echoes[0]?.alive).toBe(true);
    expect(price.state.events[0]?.reason).toContain("Price drops alone never kill");
  });

  it("still kills when fees are zero and the 5% gas cap would block a copy", () => {
    const state = emptyState();
    state.echoes = [echo({ pendingFees: "0" })];
    state.fees = "0";
    const died = applyStep(state, {
      ...input(),
      trades: [],
      gasPerAction: 1n,
      echoMoves: [{ id: "m-zero-fees", holder: HOLDER, balanceBefore: 10n * WAD, balanceAfter: 0n, valueUsdAfter: 0n }],
    });
    expect(died.actions).toEqual([{ type: "kill", holder: HOLDER, reason: "Holder sold or transferred $MIMIQ and now holds less than $10." }]);
    expect(died.actions.some((action) => action.type === "claim")).toBe(false);
    expect(died.state.echoes[0]?.alive).toBe(false);
    expect(died.state.events.some((event) => event.reason.includes("5% of fees"))).toBe(false);
  });

  it("kills on a real drop even when the runner already refreshed echoBalance", () => {
    const state = base();
    state.echoes[0]!.echoBalance = WAD; // runner wrote the new balance before applyStep
    const died = applyStep(state, {
      ...input(),
      trades: [],
      echoMoves: [{ id: "m2", holder: HOLDER, balanceBefore: 10n * WAD, balanceAfter: WAD, valueUsdAfter: 9n * WAD }],
    });
    expect(died.actions.map((action) => action.type)).toContain("kill");
    expect(died.state.echoes[0]?.alive).toBe(false);
  });

  it("does not relight a dead Mimiq when a spawn log is replayed", () => {
    const state = base();
    state.echoes[0]!.alive = false;
    const replayed = applyStep(state, {
      ...input(),
      trades: [],
      spawned: [{ holder: HOLDER, wallet: WALLET, at: day }],
    });
    expect(replayed.state.echoes).toHaveLength(1);
    expect(replayed.state.echoes[0]?.alive).toBe(false);
    expect(replayed.actions).toHaveLength(0);

    const laterBuy = applyStep(replayed.state, input());
    expect(laterBuy.actions).toHaveLength(0);
    expect(laterBuy.state.echoes[0]?.alive).toBe(false);
  });

  it("does not auto-spawn when a wallet merely holds $50 of $MIMQ", () => {
    const funded = emptyState();
    funded.fees = (10n * WAD).toString();
    const idle = applyStep(funded, {
      ...input(),
      trades: [],
    });
    expect(idle.actions).toHaveLength(0);
    expect(idle.state.echoes).toHaveLength(0);

    const born = applyStep(idle.state, {
      ...input(),
      trades: [],
      spawned: [{ holder: HOLDER, wallet: WALLET, at: day, tokenId: HOLDER }],
    });
    expect(born.actions).toHaveLength(0);
    expect(born.state.echoes).toHaveLength(1);
    expect(born.state.echoes[0]?.alive).toBe(true);
    expect(born.state.echoes[0]?.wallet).toBe(WALLET);
    expect(born.state.events[0]?.reason).toContain("Activated a Mimiq");

    born.state.echoes[0]!.hypeBalance = 1n * WAD;
    const copied = applyStep(born.state, input());
    expect(copied.actions.map((action) => action.type)).toEqual(["copy_buy"]);
  });

  it("starts a fresh life only after a Spawned event, then copies again", () => {
    const state = base();
    state.echoes[0]!.alive = false;
    state.echoes[0]!.copied = [TOKEN];
    state.echoes[0]!.hypeBalance = 4n * WAD;
    const freshWallet = "0x0000000000000000000000000000000000000e02" as Address;
    const waiting = applyStep(state, {
      ...input(),
      trades: [],
    });
    expect(waiting.actions).toHaveLength(0);
    expect(waiting.state.echoes[0]?.alive).toBe(false);

    const born = applyStep(waiting.state, {
      ...input(),
      trades: [],
      spawned: [{ holder: HOLDER, wallet: freshWallet, at: day, tokenId: "0x1000000000000000000000000000000000000ada" }],
    });
    expect(born.state.echoes).toHaveLength(2);
    expect(born.state.echoes[0]?.alive).toBe(false);
    expect(born.state.echoes[0]?.copied).toEqual([TOKEN]);
    expect(born.state.echoes[1]?.alive).toBe(true);
    expect(born.state.echoes[1]?.wallet).toBe(freshWallet);
    expect(born.state.echoes[1]?.copied).toEqual([]);
    expect(born.state.echoes[1]?.hypeBalance).toBe(0n);
    expect(born.state.echoes[1]?.tokenId).toBe("0x1000000000000000000000000000000000000ada");
    expect(born.state.events[0]?.reason).toContain("Activated a new Mimiq");

    born.state.echoes[1]!.hypeBalance = 1n * WAD;
    const copied = applyStep(born.state, input());
    expect(copied.actions.map((action) => action.type)).toEqual(["copy_buy"]);
    expect(copied.actions[0] && copied.actions[0].type === "copy_buy" ? copied.actions[0].wallet : "").toBe(freshWallet);
  });

  it("does not repeat an identical price-check hold every tick", () => {
    const once = applyStep(base(), { ...input(), trades: [], priceChecks: [{ holder: HOLDER, balance: 10n * WAD, valueUsd: 4n * WAD }] });
    const twice = applyStep(once.state, { ...input(), trades: [], priceChecks: [{ holder: HOLDER, balance: 10n * WAD, valueUsd: 4n * WAD }] });
    expect(twice.state.events.length).toBe(once.state.events.length);
  });

  it("does not spawn from a $MIMQ transfer, even at $50", () => {
    const funded = emptyState();
    funded.fees = (10n * WAD).toString();
    const first = applyStep(funded, {
      ...input(),
      trades: [],
      echoMoves: [{ id: "buy-mimq", holder: HOLDER, balanceBefore: 0n, balanceAfter: 10n * WAD, valueUsdAfter: 50n * WAD }],
    });
    expect(first.actions).toHaveLength(0);
    expect(first.state.echoes).toHaveLength(0);
  });

  it("refuses a copy when gas would pass 5% of fees", () => {
    const state = base();
    state.fees = "1000";
    state.gasSpent = "50";
    const { actions, state: next } = applyStep(state, { ...input(), gasPerAction: 1n });
    expect(actions).toHaveLength(0);
    expect(next.events[0]?.reason).toContain("5% of fees");
  });

  it("pays winners once when the UTC day rolls", () => {
    const state = base();
    state.lastWinnerDay = day;
    state.fills = [
      { holder: HOLDER, token: TOKEN, side: "buy", hype: 2n * WAD, tokens: 10n * WAD, ts: day - 20 },
      { holder: HOLDER, token: TOKEN, side: "sell", hype: 5n * WAD, tokens: 10n * WAD, ts: day + 20 },
    ];
    const { actions } = applyStep(state, { ...input(), trades: [], now: day + 86_400 });
    expect(actions.some((action) => action.type === "pay_winners")).toBe(true);
    const again = applyStep(actions.length ? { ...state, lastWinnerDay: day + 86_400 } : state, {
      ...input(),
      trades: [],
      now: day + 86_400 + 10,
    });
    expect(again.actions.some((action) => action.type === "pay_winners")).toBe(false);
  });

  it("does not treat a plain transfer as a trade", () => {
    const trades = tradesInRange({
      transfers: [{ token: TOKEN, from: HOLDER, to: "0x00000000000000000000000000000000000000f1", amount: 3n, tx: "0x1" }],
      swaps: [],
      holders: [HOLDER],
      router: "0x00000000000000000000000000000000000000r1",
      venue: "0x00000000000000000000000000000000000000ee",
      balanceOf: () => 0n,
    });
    expect(trades).toHaveLength(0);
  });
});

function input(over: {
  id?: string;
  at?: number;
  createdAt?: number;
  creator?: Address;
  side?: "buy" | "sell";
  tokenAmount?: bigint;
  ownerBalanceBefore?: bigint;
} = {}) {
  const at = over.at ?? day;
  return {
    now: at,
    block: 10n,
    spawned: [],
    killed: [] as Address[],
    trades: [
      {
        id: over.id ?? "t1",
        holder: HOLDER,
        token: TOKEN,
        side: over.side ?? "buy",
        tokenAmount: over.tokenAmount ?? 5n * WAD,
        ownerBalanceBefore: over.ownerBalanceBefore ?? 0n,
        at,
      },
    ],
    echoMoves: [],
    priceChecks: [],
    markets: { [TOKEN]: market({ createdAt: over.createdAt ?? 1_000, creator: over.creator ?? CREATOR }) },
    hypeUsdWad: 20n * WAD,
    quoteBuy: () => 4n * WAD,
    quoteSell: () => 1n * WAD,
    feesDeposited: 0n,
    gasPerAction: 1n,
  };
}
