"use client";

import Link from "next/link";
import { Leaderboard } from "@/components/leaderboard";
import { StatStrip } from "@/components/stat-strip";
import { TradeTable } from "@/components/trade-table";
import { useLive } from "@/components/live-provider";

function Pools({ fees, living, symbol }: { fees: number; living: number; symbol: string }) {
  const treasury = fees / 2;
  const daily = treasury * 0.1;
  return (
    <section className="panel-block">
      <header className="block-head">
        <h2>Pool and fees</h2>
        <span>From fees seen</span>
      </header>
      <dl className="pools">
        <div>
          <dt>Treasury</dt>
          <dd>{treasury.toFixed(2)} {symbol}</dd>
          <p>Half of fees stay here.</p>
        </div>
        <div>
          <dt>Living share</dt>
          <dd>{treasury.toFixed(2)} {symbol}</dd>
          <p>Split across {living} brokers on duty.</p>
        </div>
        <div>
          <dt>Daily three</dt>
          <dd>{daily.toFixed(2)} {symbol}</dd>
          <p>10% of the treasury, a setting.</p>
        </div>
      </dl>
    </section>
  );
}

export function Desk() {
  const live = useLive();
  return (
    <div className="stack">
      <StatStrip />
      {live.sample ? (
        <p className="notice">Sample book. The engine is not connected, so this tape is a labeled preview, not the chain.</p>
      ) : live.book.echoes.length === 0 ? (
        <p className="notice">Engine connected. No Mimiqs activated yet — hold $50 of $MIMQ and activate the first Mimiq on /me.</p>
      ) : null}
      <div className="split">
        <TradeTable rows={live.events} />
        <aside className="rail">
          <Leaderboard limit={3} />
          <Pools fees={live.fees} living={live.living} symbol={live.book.nativeSymbol ?? "ETH"} />
          <Link className="text-link" href="/winners">Open the full board</Link>
        </aside>
      </div>
    </div>
  );
}
