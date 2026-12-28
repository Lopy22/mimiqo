"use client";

import Link from "next/link";
import { useLive } from "@/components/live-provider";
import { callSign } from "@/lib/broker";
import { EthUsd } from "@/components/eth-usd";

export function Leaderboard({ limit }: { limit?: number }) {
  const { book } = useLive();
  const ethUsd = book.ethUsd ?? book.nativeUsd;
  const rows = limit ? book.winners.slice(0, limit) : book.winners;
  return (
    <section className="panel-block">
      <header className="block-head">
        <h2>Top Mimiqs today</h2>
        <span>{book.dayLabel}</span>
      </header>
      <div className="table-scroll">
        <table className="tape">
          <thead>
            <tr>
              <th className="num">#</th>
              <th>Mimiq</th>
              <th className="num">Day PnL</th>
              <th className="num">Gain</th>
              <th className="num">Trades</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="empty">No living Mimiq finished the day in profit with a trade.</td>
              </tr>
            ) : rows.map((row) => (
              <tr key={row.holder}>
                <td className="num">{row.rank}</td>
                <td>
                  <Link href={`/mimiq/${row.holder}`}>{callSign(row.holder)}</Link>
                  <span className="sub">{row.name}</span>
                </td>
                <td className="num mono"><EthUsd label={row.dayPnlHype} ethUsd={ethUsd} /></td>
                <td className="num mono">{row.percentLabel}</td>
                <td className="num">{row.tradeCount}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > 0 ? <p className="panel-foot"><a className="text-link" href="/api/winners">Download CSV</a></p> : null}
    </section>
  );
}
