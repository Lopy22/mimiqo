import { resolveProfile, rpcUrlFor } from "./chain.js";
import { DEFAULTS } from "./config.js";
import { formatCardHype, formatEventAmount, formatHype, formatTokenAmount, formatUsd } from "./format.js";
import type { EngineState, PublicEvent } from "./loop.js";
import { dayTradingPnl, rankWinners, utcDayStart } from "./winners.js";

function weiNumber(value: string | undefined): number {
  return Number(BigInt(value ?? "0")) / 1e18;
}

function nativeLabel(wei: bigint, symbol: string): string {
  return `${formatHype(wei)} ${symbol}`;
}

function cardLabel(wei: bigint, symbol: string): string {
  return `${formatCardHype(wei)} ${symbol}`;
}

function winnerShareLabel(): string {
  const raw = Number(process.env.WINNER_TREASURY_SHARE_BPS || DEFAULTS.winnerShareBps);
  const bps = Number.isFinite(raw) && raw >= 0 ? raw : DEFAULTS.winnerShareBps;
  const pct = bps / 100;
  const label = Number.isInteger(pct) ? String(pct) : pct.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
  return `${label}% of treasury fees (a setting, default ${DEFAULTS.winnerShareBps / 100}%)`;
}

export function claimedFeesWei(state: EngineState): bigint {
  const fees = BigInt(state.fees || "0");
  const held = BigInt(state.treasuryBalance || "0") + BigInt(state.echoLiability || "0");
  return fees > held ? fees : held;
}

function usdOrNull(eth: number, ethUsd: number | null): number | null {
  if (ethUsd === null || !Number.isFinite(ethUsd) || ethUsd <= 0 || !Number.isFinite(eth)) return null;
  return eth * ethUsd;
}

export function snapshotOf(state: EngineState, now: number, block: number | null, latencyMs: number | null) {
  const profile = resolveProfile();
  const symbol = profile.nativeSymbol;
  const day = utcDayStart(now);
  const echoes = state.echoes.map((echo) => {
    const mark = (token: string) => {
      const amount = BigInt(echo.positions[token] ?? "0");
      const value = BigInt(echo.positionHype?.[token] ?? "0");
      if (amount === 0n) return 0n;
      return (value * 10n ** 18n) / amount;
    };
    const pnl = dayTradingPnl({
      holder: echo.holder,
      fills: state.fills,
      dayStart: day,
      dayEnd: day + 86_400,
      markHypePerToken: mark,
    });
    const bagValue = Object.values(echo.positionHype ?? {}).reduce((sum, value) => sum + BigInt(value || "0"), 0n);
    const pending = BigInt(echo.pendingFees ?? "0");
    const held = echo.hypeBalance + pending;
    const portfolio = echo.hypeBalance + bagValue;
    const positions = Object.entries(echo.positions)
      .filter(([, amount]) => BigInt(amount) > 0n)
      .map(([token, amount]) => ({
        symbol: echo.symbolByToken[token] ?? "TOKEN",
        amount: formatTokenAmount(BigInt(amount)),
        valueHype: `${formatHype(BigInt(echo.positionHype?.[token] ?? "0"))} ${symbol}`,
      }));
    return {
      holder: echo.holder,
      name: short(echo.holder),
      echoWallet: echo.wallet,
      tokenId: echo.tokenId ? `0x${echo.tokenId.replace(/^0x/i, "").padStart(echo.tokenId.replace(/^0x/i, "").length > 40 ? 64 : 40, "0")}` : echo.tokenId,
      alive: echo.alive,
      spawnedAt: new Date(echo.spawnedAt * 1000).toISOString(),
      hypeBalance: cardLabel(echo.hypeBalance, symbol),
      nativeBalance: cardLabel(echo.hypeBalance, symbol),
      heldBalance: cardLabel(held, symbol),
      echoValueUsd: formatUsd(BigInt(echo.echoValueUsd ?? "0")),
      positions,
      portfolioValue: nativeLabel(portfolio, symbol),
      pendingFees: cardLabel(pending, symbol),
      dayPnlHype: `${formatHype(pnl.pnl)} ${symbol}`,
      tradeCount: pnl.tradeCount,
      percentLabel: `${(Number(pnl.percentBps) / 100).toFixed(0)}%`,
      summary: echo.alive ? "Alive. The engine is watching this wallet's trades." : `Dead. Its ${symbol} was recycled to the Mimiqs still alive.`,
    };
  });
  const winners = rankWinners(
    state.echoes.map((echo) => {
      const pnl = dayTradingPnl({
        holder: echo.holder,
        fills: state.fills,
        dayStart: day,
        dayEnd: day + 86_400,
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
  ).map((row, index) => ({
    rank: index + 1,
    holder: row.holder,
    name: short(row.holder),
    echoWallet: row.echoWallet,
    dayPnlHype: `${formatHype(row.pnl)} ${symbol}`,
    dayPnlWei: row.pnl.toString(),
    percentBps: Number(row.percentBps),
    percentLabel: `${(Number(row.percentBps) / 100).toFixed(0)}%`,
    tradeCount: row.tradeCount,
    spawnedAt: row.spawnedAt,
  }));
  const livingEchoes = state.echoes.filter((echo) => echo.alive);
  const deadCount = state.echoes.filter((echo) => !echo.alive).length;
  const livingBalance = livingEchoes.reduce((sum, echo) => sum + echo.hypeBalance, 0n);
  const avgLiving = livingEchoes.length === 0 ? 0n : livingBalance / BigInt(livingEchoes.length);
  const fees = BigInt(state.fees || "0");
  const treasury = BigInt(state.treasuryBalance ?? "0");
  const livingPool = BigInt(state.echoLiability ?? "0");
  const claimed = claimedFeesWei(state);
  const unclaimed = BigInt(state.unclaimedFees || "0");
  const totalTokenFees = claimed + unclaimed;
  const ethUsd = typeof state.ethUsd === "number" && Number.isFinite(state.ethUsd) && state.ethUsd > 0 ? state.ethUsd : null;
  const claimedFeesEth = Number(claimed) / 1e18;
  const unclaimedFeesEth = Number(unclaimed) / 1e18;
  const totalTokenFeesEth = Number(totalTokenFees) / 1e18;
  const recycled = BigInt(state.recycled ?? "0");
  const dayLabel = new Date(now * 1000).toLocaleDateString("en-GB", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" }) + ", UTC";
  const scorecard = {
    livingCount: livingEchoes.length,
    deadCount,
    totalRecycledNative: weiNumber(state.recycled),
    totalRecycledEth: weiNumber(state.recycled),
    totalFeesCollected: weiNumber(state.fees),
    treasuryBalance: weiNumber(state.treasuryBalance),
    livingFeePool: weiNumber(state.echoLiability),
    totalLivingBalance: Number(livingBalance) / 1e18,
    avgLivingBalance: Number(avgLiving) / 1e18,
    livingCountLabel: String(livingEchoes.length),
    deadCountLabel: String(deadCount),
    recycledLabel: nativeLabel(recycled, symbol),
    feesLabel: nativeLabel(fees, symbol),
    treasuryLabel: nativeLabel(treasury, symbol),
    livingPoolLabel: nativeLabel(livingPool, symbol),
    avgLivingLabel: nativeLabel(avgLiving, symbol),
    totalLivingLabel: nativeLabel(livingBalance, symbol),
  };
  return {
    mode: "live" as const,
    profile: profile.id,
    chainId: profile.chainId,
    chainName: profile.name,
    nativeSymbol: symbol,
    rpcUrl: rpcUrlFor(profile),
    explorerUrl: process.env.EXPLORER_URL || profile.explorerUrl,
    dayLabel,
    winnerShareLabel: winnerShareLabel(),
    entries: state.events.map((event) => ({
      ...event,
      amount: formatEventAmount(event.amount, event.kind, event.tokenSymbol, symbol),
    })),
    echoes,
    winners,
    scorecard,
    stats: {
      hypeCopied: weiNumber(state.hypeCopied),
      living: livingEchoes.length,
      fees: weiNumber(state.fees),
      block,
      latencyMs,
      ...scorecard,
      unclaimedFeesEth,
      unclaimedFeesLabel: nativeLabel(unclaimed, symbol),
      claimedFeesEth,
      claimedFeesLabel: nativeLabel(claimed, symbol),
      totalTokenFeesEth,
      totalTokenFeesLabel: nativeLabel(totalTokenFees, symbol),
      unclaimedFeesUsd: usdOrNull(unclaimedFeesEth, ethUsd),
      claimedFeesUsd: usdOrNull(claimedFeesEth, ethUsd),
      totalTokenFeesUsd: usdOrNull(totalTokenFeesEth, ethUsd),
      feeEscrowAddress: state.feeEscrowAddress ?? null,
    },
  };
}

function short(holder: string): string {
  return holder.length > 10 ? `${holder.slice(0, 6)}…${holder.slice(-4)}` : holder;
}

export type LiveSnapshot = ReturnType<typeof snapshotOf> & { entries: PublicEvent[] };
