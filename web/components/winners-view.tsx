"use client";

import { ClaimPrize } from "@/components/claim-prize";
import { Leaderboard } from "@/components/leaderboard";
import { PrizeBar } from "@/components/prize-bar";
import { useLive } from "@/components/live-provider";
import { callSign } from "@/lib/broker";
import { EthUsd } from "@/components/eth-usd";
import Link from "next/link";

export function WinnersView() {
  const { book, sample } = useLive();
  const ethUsd = book.ethUsd ?? book.nativeUsd;
  const leaders = [...book.echoes]
    .filter((echo) => echo.alive)
    .sort((a, b) => (Number.parseFloat(b.dayPnlHype) || 0) - (Number.parseFloat(a.dayPnlHype) || 0))
    .slice(0, 3);
  return (
    <div className="stack">
      <header className="page-head">
        <p className="eyebrow">00:00 UTC</p>
        <h1>Top Mimiqs today.</h1>
        <p className="hero-copy">
          Profit for the UTC day, then percent gain, then age. A dead Mimiq cannot win.
          The daily top-3 ETH prize pays straight to each winning holder&apos;s personal wallet. The Mimiq wallet stays locked as arena ammo.
          {sample ? " This board is the sample day until the engine is reachable." : " This board is from the engine."}
        </p>
      </header>
      <PrizeBar />
      <ClaimPrize />
      {book.winners.length === 0 ? (
        <section className="panel-block">
          <header className="block-head">
            <h2>Live leaders</h2>
            <span>{leaders.length}</span>
          </header>
          <div className="table-scroll">
            <table className="tape">
              <thead>
                <tr>
                  <th className="num">#</th>
                  <th>Mimiq</th>
                  <th className="num">Day PnL</th>
                  <th className="num">Gain</th>
                </tr>
              </thead>
              <tbody>
                {leaders.length === 0 ? (
                  <tr><td colSpan={4} className="empty">No living Mimiq has a lead yet.</td></tr>
                ) : leaders.map((echo, index) => (
                  <tr key={echo.tokenId ?? echo.holder}>
                    <td className="num">{index + 1}</td>
                    <td><Link href={`/mimiq/${echo.holder}`}>{callSign(echo.holder)}</Link></td>
                    <td className="num mono"><EthUsd label={echo.dayPnlHype} ethUsd={ethUsd} /></td>
                    <td className="num mono">{echo.percentLabel}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <Leaderboard />
      )}
    </div>
  );
}
