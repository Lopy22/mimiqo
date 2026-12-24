import { formatEthValue, formatNativeAmount, formatTradeAmount } from "@/lib/amounts";
import { callSign } from "@/lib/broker";
import type { Book, EchoProfile } from "@/lib/present";

export function prizePoolLabel(book: Book): string {
  const symbol = book.nativeSymbol ?? "ETH";
  const treasury = book.scorecard?.treasuryBalance ?? book.stats?.treasuryBalance ?? 0;
  return formatEthValue(treasury * 0.1, symbol);
}

export function msUntilUtcMidnight(now = Date.now()): number {
  const date = new Date(now);
  const next = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + 1);
  return Math.max(0, next - now);
}

export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  return [hours, minutes, seconds].map((part) => String(part).padStart(2, "0")).join(":");
}

export function sweptLabel(book: Book, echo: EchoProfile): string {
  const symbol = book.nativeSymbol ?? "ETH";
  const death = book.entries.find(
    (entry) => entry.kind === "death" && entry.holder.toLowerCase() === echo.holder.toLowerCase(),
  );
  if (death?.amount) {
    const formatted = formatTradeAmount(death, symbol);
    if (formatted !== "—") return formatted.includes(symbol) ? formatted : formatNativeAmount(formatted, symbol);
  }
  const dead = book.echoes.filter((item) => !item.alive);
  if (dead.length === 1 && book.scorecard?.recycledLabel) return book.scorecard.recycledLabel;
  if (book.scorecard && book.scorecard.totalRecycledNative > 0 && dead.length > 0) {
    return formatEthValue(book.scorecard.totalRecycledNative / dead.length, symbol);
  }
  return `0 ${symbol}`;
}

export function latestKill(book: Book): { echo: EchoProfile; swept: string; at: string | null; line: string } | null {
  const death = book.entries.find((entry) => entry.kind === "death");
  const dead = book.echoes.filter((echo) => !echo.alive);
  const echo = death
    ? dead.find((item) => item.holder.toLowerCase() === death.holder.toLowerCase()) ?? dead[0]
    : dead[0];
  if (!echo) return null;
  const swept = sweptLabel(book, echo);
  const at = death?.at ? new Date(death.at).toISOString().slice(11, 16) : null;
  return {
    echo,
    swept,
    at: at && at !== "Invalid" ? `${at} UTC` : null,
    line: `LATEST KILL · ${callSign(echo.holder)} died — ${swept} fed to survivors`,
  };
}

export function lifeKey(echo: EchoProfile): string {
  return `${echo.tokenId ?? echo.holder}-${echo.alive ? "alive" : "dead"}`;
}
