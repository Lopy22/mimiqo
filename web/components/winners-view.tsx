"use client";

import { Leaderboard } from "@/components/leaderboard";
import { useLive } from "@/components/live-provider";

export function WinnersView() {
  const { sample } = useLive();
  return (
    <div className="stack">
      <header className="page-head">
        <p className="eyebrow">00:00 UTC</p>
        <h1>Top brokers today.</h1>
        <p className="hero-copy">
          Profit for the UTC day, then percent gain, then age. A retired broker cannot win.
          {sample ? " This board is the sample day until the engine is reachable." : " This board is from the engine."}
        </p>
      </header>
      <Leaderboard />
    </div>
  );
}
