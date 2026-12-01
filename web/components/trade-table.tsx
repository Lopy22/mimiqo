"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { shortAddress, type Entry, type Kind } from "@/lib/present";

const ACTION: Record<Kind, string> = {
  copy_buy: "Buy",
  copy_sell: "Sell",
  skip: "Skip",
  spawn: "Born",
  death: "Dead",
  hold: "Hold",
  claim: "Fee",
};

function clock(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toISOString().slice(11, 19);
}

export function TradeTable({ rows, title = "Copy tape" }: { rows: Entry[]; title?: string }) {
  const newest = rows[0]?.id;
  const seen = useRef(newest);
  const flash = newest !== seen.current;
  useEffect(() => {
    seen.current = newest;
  }, [newest]);

  return (
    <section className="panel-block">
      <header className="block-head">
        <h2>{title}</h2>
        <span>{rows.length} rows</span>
      </header>
      <div className="table-scroll tape-window">
        <table className="tape">
          <thead>
            <tr>
              <th>UTC</th>
              <th>Mimiq</th>
              <th>Action</th>
              <th>Market</th>
              <th className="num">Size</th>
              <th className="col-note">Note</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="empty">No copies yet.</td>
              </tr>
            ) : rows.map((row, index) => (
              <tr key={row.id} className={index === 0 && flash ? "is-new" : undefined} data-kind={row.kind}>
                <td className="mono" data-label="UTC">{clock(row.at)}</td>
                <td data-label="Mimiq">
                  <Link href={`/mimiq/${row.holder}`}>{row.name}</Link>
                  <span className="sub mono">{shortAddress(row.holder)}</span>
                </td>
                <td data-label="Action"><span className={`pill pill-${row.kind}`}>{ACTION[row.kind]}</span></td>
                <td className="mono" data-label="Market">{row.tokenSymbol}</td>
                <td className="num mono" data-label="Size">{row.amount ?? "—"}</td>
                <td className="col-note" data-label="Note">{row.reason}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
