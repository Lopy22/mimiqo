import { decideBuy, decideSell, decideSpawn } from "./decisions.js";
import { decideDeath } from "./death.js";
import { trySpendGas, type Ledger } from "./gas.js";
import { DEFAULTS } from "./config.js";
import type { Fill } from "./winners.js";
import { dayTradingPnl, rankWinners, utcDayStart } from "./winners.js";

export type Address = `0x${string}`;

export type PlannedAction =
  | { type: "spawn"; holder: Address }
  | { type: "copy_buy"; holder: Address; wallet: Address; token: Address; hypeIn: bigint; minOut: bigint }
  | { type: "approve"; holder: Address; wallet: Address; token: Address; amount: bigint }
  | { type: "copy_sell"; holder: Address; wallet: Address; token: Address; tokenIn: bigint; minOut: bigint }
  | { type: "claim"; holder: Address }
  | { type: "kill"; holder: Address; reason: string }
  | { type: "pay_winners"; holders: Address[] };

export type EchoState = {
  holder: Address;
  wallet: Address;
  alive: boolean;
  everSpawned: boolean;
  spawnedAt: number;
  echoBalance: bigint;
  hypeBalance: bigint;
  positions: Record<string, string>;
  copied: string[];
  symbolByToken: Record<string, string>;
  tokenId?: string;
};

export type PublicEvent = {
  id: string;
  at: string;
  holder: string;
  name: string;
  echoWallet: string;
  kind: string;
  tokenSymbol: string;
  reason: string;
  amount?: string;
  /** Transaction hash, filled in by the runner after the operator sends it. */
  tx?: string;
};

export type EngineState = {
  cursor: string;
  echoes: EchoState[];
  events: PublicEvent[];
  fills: Fill[];
  fees: string;
  gasSpent: string;
  hypeCopied: string;
  lastWinnerDay: number;
  pendingSpawns: string[];
};

export type MarketView = {
  token: Address;
  symbol: string;
  creator: Address;
  createdAt: number;
  liquidityHype: bigint;
  buyFeeBps: number;
  normalFeeBps: number;
};

export type StepInput = {
  now: number;
  block: bigint;
  spawned: { holder: Address; wallet: Address; at: number; tokenId?: string }[];
  killed: Address[];
  trades: {
    id: string;
    holder: Address;
    token: Address;
    side: "buy" | "sell";
    tokenAmount: bigint;
    ownerBalanceBefore: bigint;
    at: number;
  }[];
  /** Balance changes caused by a transfer or swap. Price-only checks must not be put here. */
  echoMoves: {
    id: string;
    holder: Address;
    balanceBefore: bigint;
    balanceAfter: bigint;
    valueUsdAfter: bigint;
  }[];
  /** Same balance, new dollar value. Must never kill. */
  priceChecks: { holder: Address; balance: bigint; valueUsd: bigint }[];
  /** Holders who are not yet a Mimiq but whose bag may have crossed $50. */
  mintChecks: { holder: Address; everSpawned: boolean; alive: boolean; valueUsd: bigint }[];
  markets: Record<string, MarketView>;
  hypeUsdWad: bigint;
  quoteBuy: (token: Address, hypeIn: bigint) => bigint;
  quoteSell: (token: Address, tokenIn: bigint) => bigint;
  feesDeposited: bigint;
  gasPerAction: bigint;
  /** When true, a zero quote still plans the trade. The runner fills minOut from the router. */
  deferQuotes?: boolean;
  config?: Partial<{
    copyBps: bigint;
    minBuyUsdWad: bigint;
    minCoinAgeSec: number;
    minLiquidityHype: bigint;
    maxLiquidityBps: bigint;
    gasFeeBps: bigint;
    mintUsdWad: bigint;
    deathUsdWad: bigint;
    slippageBps: bigint;
  }>;
};

const ZERO = "0x0000000000000000000000000000000000000000" as Address;

export function emptyState(): EngineState {
  return {
  cursor: "0",
  echoes: [],
  events: [],
  fills: [],
  fees: "0",
  gasSpent: "0",
  hypeCopied: "0",
  lastWinnerDay: 0,
  pendingSpawns: [] as string[],
};
}

function addr(value: string): Address {
  return value.toLowerCase() as Address;
}

function findEcho(state: EngineState, holder: string): EchoState | undefined {
  const matches = state.echoes.filter((echo) => echo.holder === addr(holder));
  return matches.find((echo) => echo.alive) ?? matches[matches.length - 1];
}

function minOut(quoted: bigint, slippageBps: bigint): bigint {
  if (quoted <= 0n) return 0n;
  const out = (quoted * (10_000n - slippageBps)) / 10_000n;
  return out > 0n ? out : 1n;
}

function pushEvent(state: EngineState, event: PublicEvent) {
  state.events = [event, ...state.events].slice(0, 200);
}

export function applyStep(raw: EngineState, input: StepInput): { state: EngineState; actions: PlannedAction[] } {
  const state: EngineState = structuredClone(raw);
  const actions: PlannedAction[] = [];
  const cfg = {
    copyBps: DEFAULTS.copyBps,
    minBuyUsdWad: DEFAULTS.minBuyUsdWad,
    minCoinAgeSec: DEFAULTS.minCoinAgeSec,
    minLiquidityHype: DEFAULTS.minLiquidityHype,
    maxLiquidityBps: DEFAULTS.maxLiquidityBps,
    gasFeeBps: DEFAULTS.gasFeeBps,
    mintUsdWad: DEFAULTS.mintUsdWad,
    deathUsdWad: DEFAULTS.deathUsdWad,
    slippageBps: 100n,
    ...input.config,
  };
  let ledger: Ledger = { fees: BigInt(state.fees) + input.feesDeposited, spent: BigInt(state.gasSpent) };
  state.fees = ledger.fees.toString();

  const spend = (holder: Address, kind: string, tokenSymbol: string): boolean => {
    const next = trySpendGas(ledger, input.gasPerAction, cfg.gasFeeBps);
    if (!next.ok) {
      pushEvent(state, {
        id: `gas-${input.block}-${state.events.length}`,
        at: new Date(input.now * 1000).toISOString(),
        holder,
        name: shortName(holder),
        echoWallet: findEcho(state, holder)?.wallet ?? ZERO,
        kind: "skip",
        tokenSymbol,
        reason: next.reason,
      });
      return false;
    }
    ledger = next.ledger;
    state.gasSpent = ledger.spent.toString();
    return true;
  };

  for (const born of input.spawned) {
    const holder = addr(born.holder);
    const existing = findEcho(state, holder);
    state.pendingSpawns = state.pendingSpawns.filter((holder) => holder !== addr(born.holder));
    if (existing) {
      const wallet = addr(born.wallet);
      const replay = state.echoes.some((echo) => echo.holder === holder && echo.wallet === wallet);
      // A repeated Spawned log for a wallet we already know must not relight a dead Mimiq.
      if (!existing.alive && replay) continue;
      if (!existing.alive) {
        state.echoes.push({
          holder,
          wallet,
          alive: true,
          everSpawned: true,
          spawnedAt: born.at,
          echoBalance: 0n,
          hypeBalance: 0n,
          positions: {},
          copied: [],
          symbolByToken: {},
          tokenId: born.tokenId,
        });
        pushEvent(state, {
          id: `spawn-${holder}-${born.at}-next`,
          at: new Date(born.at * 1000).toISOString(),
          holder,
          name: shortName(holder),
          echoWallet: wallet,
          kind: "spawn",
          tokenSymbol: "MIMQ",
          reason: "Minted a new Mimiq. The last one is dead, and this wallet holds at least $50 of $MIMQ again.",
        });
        continue;
      }
      existing.wallet = wallet;
      existing.everSpawned = true;
      if (born.tokenId) existing.tokenId = born.tokenId;
      continue;
    }
    state.echoes.push({
      holder,
      wallet: addr(born.wallet),
      alive: true,
      everSpawned: true,
      spawnedAt: born.at,
      echoBalance: 0n,
      hypeBalance: 0n,
      positions: {},
      copied: [],
      symbolByToken: {},
      tokenId: born.tokenId,
    });
    pushEvent(state, {
      id: `spawn-${holder}-${born.at}`,
      at: new Date(born.at * 1000).toISOString(),
      holder,
      name: shortName(holder),
      echoWallet: addr(born.wallet),
      kind: "spawn",
      tokenSymbol: "MIMQ",
      reason: "Minted a Mimiq. This wallet holds at least $50 of $MIMQ, and it has never had a Mimiq before.",
    });
  }

  for (const holder of input.killed) {
    const echo = findEcho(state, holder);
    if (!echo) continue;
    echo.alive = false;
    echo.hypeBalance = 0n;
  }

  for (const check of input.mintChecks) {
    const holder = addr(check.holder);
    if (state.pendingSpawns.includes(holder)) continue;
    const decision = decideSpawn({
      everSpawned: check.everSpawned || Boolean(findEcho(state, holder)?.everSpawned),
      alive: check.alive || Boolean(findEcho(state, holder)?.alive),
      valueUsdWad: check.valueUsd,
      mintUsdWad: cfg.mintUsdWad,
    });
    if (decision.kind !== "spawn") continue;
    if (!spend(holder, "spawn", "MIMQ")) continue;
    actions.push({ type: "spawn", holder });
    state.pendingSpawns.push(holder);
  }

  for (const trade of input.trades) {
    const echo = findEcho(state, trade.holder);
    if (!echo || !echo.alive) continue;
    const market = input.markets[addr(trade.token)];
    const symbol = market?.symbol ?? "TOKEN";
    echo.symbolByToken[addr(trade.token)] = symbol;
    if (trade.side === "buy") {
      const decision = decideBuy({
        echoAlive: true,
        holder: echo.holder,
        token: trade.token,
        tokenIsEcho: false,
        creator: market?.creator,
        coinAgeSec: market ? Math.max(0, trade.at - market.createdAt) : 0,
        minCoinAgeSec: cfg.minCoinAgeSec,
        liquidityHype: market?.liquidityHype ?? 0n,
        minLiquidityHype: cfg.minLiquidityHype,
        buyFeeBps: market?.buyFeeBps ?? 0,
        normalFeeBps: market?.normalFeeBps ?? 0,
        alreadyCopied: echo.copied.includes(addr(trade.token)),
        echoHypeBalance: echo.hypeBalance,
        copyBps: cfg.copyBps,
        hypeUsdWad: input.hypeUsdWad,
        minBuyUsdWad: cfg.minBuyUsdWad,
        maxLiquidityBps: cfg.maxLiquidityBps,
      });
      if (decision.kind !== "copy_buy" || decision.amountHype === undefined) {
        record(state, echo, decision.kind, symbol, decision.reason, trade.id);
        continue;
      }
      const quoted = input.quoteBuy(addr(trade.token), decision.amountHype);
      const floor = minOut(quoted, cfg.slippageBps);
      if (floor === 0n && !input.deferQuotes) {
        record(state, echo, "skip", symbol, "Skipped. The pool quoted zero tokens back.", `${trade.id}-quote`);
        continue;
      }
      if (!spend(echo.holder, "copy_buy", symbol)) continue;
      record(state, echo, "copy_buy", symbol, decision.reason, trade.id, decision.amountHype);
      actions.push({
        type: "copy_buy",
        holder: echo.holder,
        wallet: echo.wallet,
        token: addr(trade.token),
        hypeIn: decision.amountHype,
        minOut: floor,
      });
      echo.copied.push(addr(trade.token));
      echo.hypeBalance -= decision.amountHype;
      const held = BigInt(echo.positions[addr(trade.token)] ?? "0") + quoted;
      echo.positions[addr(trade.token)] = held.toString();
      state.hypeCopied = (BigInt(state.hypeCopied) + decision.amountHype).toString();
      state.fills.push({
        holder: echo.holder,
        token: trade.token,
        side: "buy",
        hype: decision.amountHype,
        tokens: quoted,
        ts: trade.at,
      });
      continue;
    }

    const decision = decideSell({
      echoAlive: true,
      ownerBalanceBefore: trade.ownerBalanceBefore,
      ownerSold: trade.tokenAmount,
      echoPosition: BigInt(echo.positions[addr(trade.token)] ?? "0"),
    });
    if (decision.kind !== "copy_sell" || !decision.amountTokens || decision.amountTokens === 0n) {
      record(state, echo, decision.kind, symbol, decision.reason, trade.id, undefined, decision.amountTokens);
      continue;
    }
    const quoted = input.quoteSell(addr(trade.token), decision.amountTokens);
    const floor = minOut(quoted, cfg.slippageBps);
    if (floor === 0n && !input.deferQuotes) {
      record(state, echo, "skip", symbol, "Skipped. The pool quoted zero HYPE back.", `${trade.id}-quote`);
      continue;
    }
    if (!spend(echo.holder, "copy_sell", symbol)) continue;
    record(state, echo, "copy_sell", symbol, decision.reason, trade.id, undefined, decision.amountTokens);
    actions.push({ type: "approve", holder: echo.holder, wallet: echo.wallet, token: addr(trade.token), amount: decision.amountTokens });
    actions.push({
      type: "copy_sell",
      holder: echo.holder,
      wallet: echo.wallet,
      token: addr(trade.token),
      tokenIn: decision.amountTokens,
      minOut: floor,
    });
    const left = BigInt(echo.positions[addr(trade.token)] ?? "0") - decision.amountTokens;
    echo.positions[addr(trade.token)] = (left > 0n ? left : 0n).toString();
    echo.hypeBalance += quoted;
    state.fills.push({
      holder: echo.holder,
      token: trade.token,
      side: "sell",
      hype: quoted,
      tokens: decision.amountTokens,
      ts: trade.at,
    });
  }

  for (const move of input.echoMoves) {
    const echo = findEcho(state, move.holder);
    // The runner reads balanceBefore from saved state before it refreshes echo.echoBalance,
    // so it is the authoritative "before". Reading echo.echoBalance here saw the new balance
    // and turned every real drop into a "price only" hold, so no Mimiq could ever die.
    const before = move.balanceBefore;
    const decision = decideDeath({
      balanceBefore: before,
      balanceAfter: move.balanceAfter,
      valueUsdAfter: move.valueUsdAfter,
      deathUsdWad: cfg.deathUsdWad,
    });
    if (echo) echo.echoBalance = move.balanceAfter;
    if (!echo || !echo.alive) {
      if (decision.kind === "death") {
        record(state, { holder: addr(move.holder), wallet: ZERO }, "skip", "MIMQ", "Skipped. This Mimiq is dead.", move.id);
      }
      continue;
    }
    record(state, echo, decision.kind === "death" ? "death" : "hold", "MIMQ", decision.reason, move.id);
    if (decision.kind !== "death") continue;
    if (!unwind(state, echo, actions, input, cfg.slippageBps, spend)) continue;
    echo.alive = false;
    echo.hypeBalance = 0n;
    echo.positions = {};
  }

  for (const check of input.priceChecks) {
    const echo = findEcho(state, check.holder);
    if (!echo || !echo.alive) continue;
    const decision = decideDeath({
      balanceBefore: check.balance,
      balanceAfter: check.balance,
      valueUsdAfter: check.valueUsd,
      deathUsdWad: cfg.deathUsdWad,
    });
    if (decision.kind === "death") continue;
    // Price checks run every tick. Only log a hold when it says something new for this holder,
    // otherwise identical "left it alive" rows push real copies out of the 200-event feed.
    const last = state.events.find((event) => event.holder === echo.holder);
    if (last && last.kind === "hold" && last.reason === decision.reason) continue;
    record(state, echo, "hold", "MIMQ", decision.reason, `price-${check.holder}-${input.block}`);
  }

  const day = utcDayStart(input.now);
  if (state.lastWinnerDay === 0) {
    state.lastWinnerDay = day;
  } else if (day > state.lastWinnerDay) {
    const closedStart = state.lastWinnerDay;
    const closedEnd = day;
    const ranked = rankWinners(
      state.echoes.map((echo) => {
        const pnl = dayTradingPnl({
          holder: echo.holder,
          fills: state.fills,
          dayStart: closedStart,
          dayEnd: closedEnd,
          markHypePerToken: () => 0n,
        });
        return {
          holder: echo.holder,
          echoWallet: echo.wallet,
          alive: echo.alive,
          pnl: pnl.pnl,
          percentBps: pnl.percentBps,
          tradeCount: pnl.tradeCount,
          spawnedAt: echo.spawnedAt,
        };
      }),
    );
    state.lastWinnerDay = day;
    if (ranked.length > 0 && spend(addr(ranked[0].holder), "pay", "HYPE")) {
      actions.push({ type: "pay_winners", holders: ranked.map((row) => addr(row.holder)) });
      pushEvent(state, {
        id: `winners-${closedStart}`,
        at: new Date(input.now * 1000).toISOString(),
        holder: ranked[0].holder,
        name: "Winners",
        echoWallet: ranked[0].echoWallet,
        kind: "claim",
        tokenSymbol: "HYPE",
        reason: `Paid the daily three. ${ranked.map((row, index) => `${index + 1}. ${shortName(row.holder)}`).join(" ")}`,
      });
    }
  }

  return { state, actions };
}

function unwind(
  state: EngineState,
  echo: EchoState,
  actions: PlannedAction[],
  input: StepInput,
  slippageBps: bigint,
  spend: (holder: Address, kind: string, token: string) => boolean,
): boolean {
  for (const [token, raw] of Object.entries(echo.positions)) {
    const amount = BigInt(raw);
    if (amount <= 0n) continue;
    const quoted = input.quoteSell(addr(token), amount);
    const floor = minOut(quoted, slippageBps);
    // With deferred quotes the runner fills minOut from the router, so a zero local quote is expected.
    if ((floor === 0n && !input.deferQuotes) || !spend(echo.holder, "sell", echo.symbolByToken[token] ?? "TOKEN")) return false;
    actions.push({ type: "approve", holder: echo.holder, wallet: echo.wallet, token: addr(token), amount });
    actions.push({
      type: "copy_sell",
      holder: echo.holder,
      wallet: echo.wallet,
      token: addr(token),
      tokenIn: amount,
      minOut: floor,
    });
  }
  if (!spend(echo.holder, "claim", "HYPE")) return false;
  actions.push({ type: "claim", holder: echo.holder });
  if (!spend(echo.holder, "kill", "MIMQ")) return false;
  actions.push({
    type: "kill",
    holder: echo.holder,
    reason: "Holder sold or transferred $MIMQ and now holds less than $10.",
  });
  void state;
  return true;
}

function record(
  state: EngineState,
  echo: { holder: Address; wallet: Address },
  kind: string,
  tokenSymbol: string,
  reason: string,
  id: string,
  hype?: bigint,
  tokens?: bigint,
) {
  pushEvent(state, {
    id,
    at: new Date().toISOString(),
    holder: echo.holder,
    name: shortName(echo.holder),
    echoWallet: echo.wallet,
    kind: kind === "copy_buy" || kind === "copy_sell" || kind === "skip" || kind === "death" || kind === "hold" || kind === "spawn" ? kind : "skip",
    tokenSymbol,
    reason,
    amount: hype !== undefined ? `${hype}` : tokens !== undefined ? `${tokens}` : undefined,
  });
}

function shortName(holder: string): string {
  if (!holder.startsWith("0x") || holder.length < 10) return holder;
  return `${holder.slice(0, 6)}…${holder.slice(-4)}`;
}
