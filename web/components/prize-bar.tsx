"use client";

import { useEffect, useState } from "react";
import { useLive } from "@/components/live-provider";
import { formatUsdApprox } from "@/lib/amounts";
import { formatCountdown, msUntilUtcMidnight, prizePoolLabel } from "@/lib/arena";

export function PrizeBar() {
  const { book } = useLive();
  const [clock, setClock] = useState(() => formatCountdown(msUntilUtcMidnight()));
  const symbol = book.nativeSymbol ?? "ETH";
  const treasury = book.scorecard?.treasuryBalance ?? book.stats?.treasuryBalance ?? 0;
  const prize = prizePoolLabel(book);
  const prizeAmount = prize.replace(new RegExp(`\\s*${symbol}$`), "");
  const usd = formatUsdApprox(treasury * 0.1, book.ethUsd ?? book.nativeUsd);

  useEffect(() => {
    const tick = () => setClock(formatCountdown(msUntilUtcMidnight()));
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="prize-bar" aria-label="Daily prize pool">
      <div>
        <span>Daily Prize Pool</span>
        <strong className="stat-split nowrap"><b>{prizeAmount}</b><i>{symbol}</i></strong>
        {usd ? <em>{usd}</em> : null}
      </div>
      <p>
        Pays top 3 in <b className="mono" suppressHydrationWarning>{clock}</b>
      </p>
    </div>
  );
}
