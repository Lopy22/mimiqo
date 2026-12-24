"use client";

import Link from "next/link";
import { HoldingsBoard } from "@/components/holdings-board";
import { Leaderboard } from "@/components/leaderboard";
import { SurvivalScorecard } from "@/components/survival-scorecard";
import { TradeTable } from "@/components/trade-table";
import { useLive } from "@/components/live-provider";

export function Desk() {
  const live = useLive();
  return (
    <div className="stack">
      <SurvivalScorecard />
      {live.sample ? (
        <p className="notice">Sample book. The engine is not connected, so this tape is a labeled preview, not the chain.</p>
      ) : live.book.echoes.filter((echo) => echo.alive).length === 0 ? (
        <p className="notice">Engine connected. No Mimiqs activated yet — hold $50 of $MIMQ and activate the first Mimiq on /me.</p>
      ) : null}
      <HoldingsBoard />
      <div className="split">
        <TradeTable rows={live.events} title="Survival and copy tape" />
        <aside className="rail">
          <Leaderboard limit={3} />
          <Link className="text-link" href="/winners">Open the full board</Link>
          <Link className="btn btn-primary" href="/me#activate">Activate Mimiq</Link>
        </aside>
      </div>
    </div>
  );
}
