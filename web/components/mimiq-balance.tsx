"use client";

import { cardBalancePositive, formatCardBalance, formatUsdApprox, parseNativeAmount } from "@/lib/amounts";
import type { EchoProfile } from "@/lib/present";

export function mimiqHeldLabel(echo: EchoProfile, symbol: string): string {
  if (!echo.alive) return formatCardBalance(echo.nativeBalance ?? echo.hypeBalance ?? "0", symbol);
  return formatCardBalance(echo.heldBalance ?? echo.nativeBalance ?? echo.hypeBalance, symbol);
}

export function MimiqBalance({
  echo,
  symbol,
  ethUsd,
  compact = false,
}: {
  echo: EchoProfile;
  symbol: string;
  ethUsd?: number;
  compact?: boolean;
}) {
  const wallet = formatCardBalance(echo.nativeBalance ?? echo.hypeBalance, symbol);
  if (!echo.alive) {
    return (
      <span className={compact ? "mimiq-card-balance is-swept" : "mimiq-balance is-swept"}>
        <strong>{wallet}</strong>
        {compact ? null : <em>Swept</em>}
      </span>
    );
  }
  const held = formatCardBalance(echo.heldBalance ?? echo.nativeBalance ?? echo.hypeBalance, symbol);
  const pending = echo.pendingFees;
  const showPending = cardBalancePositive(pending);
  const usd = formatUsdApprox(parseNativeAmount(held) ?? 0, ethUsd);
  return (
    <span className={compact ? "mimiq-card-balance" : "mimiq-balance"}>
      <strong>{held}</strong>
      {usd ? <small>{usd}</small> : null}
      {showPending ? (
        <em title={`Wallet ${wallet}. Claimable ${formatCardBalance(pending, symbol)}.`}>
          {wallet} wallet · {formatCardBalance(pending, symbol)} claimable
        </em>
      ) : null}
    </span>
  );
}
