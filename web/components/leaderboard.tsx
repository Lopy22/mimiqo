"use client";

import Link from "next/link";
import { useLive } from "@/components/live-provider";
import { shortAddress } from "@/lib/present";

export function Leaderboard({ limit }: { limit?: number }) {
  const { book } = useLive();
  const rows = limit ? book.winners.slice(0, limit) : book.winners;
  return (
    <section className="panel-block">
      <header className="block-head">
        <h2>Daily winners</h2>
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
                <td colSpan={5} className="empty">No Mimiq finished the day alive, in profit, and with a trade.</td>
              </tr>
            ) : rows.map((row) => (
              <tr key={row.holder}>
                <td className="num">{row.rank}</td>
                <td>
                  <Link href={`/mimiq/${row.holder}`}>{row.name}</Link>
                  <span className="sub mono">{shortAddress(row.holder)}</span>
                </td>
                <td className="num mono">{row.dayPnlHype}</td>
                <td className="num mono">{row.percentLabel}</td>
                <td className="num">{row.tradeCount}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="panel-foot"><a className="text-link" href="/api/winners">Download CSV</a></p>
    </section>
  );
}
