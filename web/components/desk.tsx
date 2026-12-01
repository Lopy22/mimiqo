"use client";

import Link from "next/link";
import { Leaderboard } from "@/components/leaderboard";
import { StatStrip } from "@/components/stat-strip";
import { TradeTable } from "@/components/trade-table";
import { useLive } from "@/components/live-provider";

export function Desk() {
  const live = useLive();
  return (
    <div className="stack">
      <StatStrip />
      {live.sample ? (
        <p className="notice">Sample book. The engine is not connected, so this tape is a labeled preview, not the chain.</p>
      ) : null}
      <div className="split">
        <TradeTable rows={live.events} />
        <div className="stack">
          <Leaderboard limit={3} />
          <Link className="text-link" href="/winners">Open the full board</Link>
        </div>
      </div>
    </div>
  );
}
