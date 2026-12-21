import { resolveProfile, rpcUrlFor } from "./chain.js";
import { formatHype, formatUsd } from "./format.js";
import type { EngineState, PublicEvent } from "./loop.js";
import { dayTradingPnl, rankWinners, utcDayStart } from "./winners.js";

export function snapshotOf(state: EngineState, now: number, block: number | null, latencyMs: number | null) {
  const profile = resolveProfile();
  const symbol = profile.nativeSymbol;
  const day = utcDayStart(now);
  const echoes = state.echoes.map((echo) => {
    const pnl = dayTradingPnl({
      holder: echo.holder,
      fills: state.fills,
      dayStart: day,
      dayEnd: day + 86_400,
      markHypePerToken: () => 0n,
    });
    const positions = Object.entries(echo.positions)
      .filter(([, amount]) => BigInt(amount) > 0n)
      .map(([token, amount]) => ({
        symbol: echo.symbolByToken[token] ?? "TOKEN",
        amount: formatHype(BigInt(amount)),
        valueHype: `${formatHype(BigInt(echo.positionHype?.[token] ?? "0"))} ${symbol}`,
      }));
    return {
      holder: echo.holder,
      name: short(echo.holder),
      echoWallet: echo.wallet,
      tokenId: echo.tokenId,
      alive: echo.alive,
      spawnedAt: new Date(echo.spawnedAt * 1000).toISOString(),
      hypeBalance: `${formatHype(echo.hypeBalance)} ${symbol}`,
      echoValueUsd: formatUsd(BigInt(echo.echoValueUsd ?? "0")),
      positions,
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
  const dayLabel = new Date(now * 1000).toLocaleDateString("en-GB", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" }) + ", UTC";
  return {
    mode: "live" as const,
    profile: profile.id,
    chainId: profile.chainId,
    chainName: profile.name,
    nativeSymbol: symbol,
    rpcUrl: rpcUrlFor(profile),
    explorerUrl: process.env.EXPLORER_URL || profile.explorerUrl,
    dayLabel,
    winnerShareLabel: "10% of treasury fees (a setting, default 10%)",
    entries: state.events,
    echoes,
    winners,
    stats: {
      hypeCopied: Number(BigInt(state.hypeCopied)) / 1e18,
      living: state.echoes.filter((echo) => echo.alive).length,
      fees: Number(BigInt(state.fees)) / 1e18,
      block,
      latencyMs,
    },
  };
}

function short(holder: string): string {
  return holder.length > 10 ? `${holder.slice(0, 6)}…${holder.slice(-4)}` : holder;
}

export type LiveSnapshot = ReturnType<typeof snapshotOf> & { entries: PublicEvent[] };
