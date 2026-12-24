"use client";

import { useEffect, useState } from "react";
import { useLive } from "@/components/live-provider";
import { formatCountdown, msUntilUtcMidnight, prizePoolLabel } from "@/lib/arena";

export function PrizeBar() {
  const { book } = useLive();
  const [clock, setClock] = useState<string | null>(null);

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
        <strong>{prizePoolLabel(book)}</strong>
      </div>
      <p>
        Pays top 3 in <b className="mono">{clock ?? "--:--:--"}</b>
      </p>
    </div>
  );
}
