"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { callSign } from "@/lib/broker";
import { useLive } from "@/components/live-provider";
import { type Entry, type Kind } from "@/lib/present";

const ACTION: Record<Kind, string> = {
  copy_buy: "Buy",
  copy_sell: "Sell",
  skip: "Skip",
  spawn: "Born",
  death: "Died · Recycled",
  hold: "Hold",
  claim: "Claim",
};

function logLine(row: Entry, sign: string): string {
  if (row.kind === "copy_buy") return `${sign} copied a buy in ${row.tokenSymbol}.`;
  if (row.kind === "copy_sell") return `${sign} copied a sale in ${row.tokenSymbol}.`;
  if (row.kind === "skip") return `${sign} passed on ${row.tokenSymbol}.`;
  if (row.kind === "death") return `${sign} died. Paper hands paid the survivors.`;
  if (row.kind === "spawn") return `${sign} came on duty.`;
  if (row.kind === "claim") return `${sign} claimed a fee share.`;
  return `${sign} stayed on duty.`;
}

function clock(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toISOString().slice(11, 19);
}

export function TradeTable({ rows, title = "Copy tape", compact = false }: { rows: Entry[]; title?: string; compact?: boolean }) {
  const newest = rows[0]?.id;
  const seen = useRef(newest);
  const flash = newest !== seen.current;
  const { book } = useLive();
  const [expanded, setExpanded] = useState(false);
  const visible = compact && !expanded ? rows.slice(0, 8) : rows;
  const living = new Set(book.echoes.filter((echo) => echo.alive).map((echo) => echo.holder.toLowerCase()));
  const known = new Set(book.echoes.map((echo) => echo.holder.toLowerCase()));
  const seedFor = (holder: string, retired: boolean) => {
    const matches = book.echoes.filter((echo) => echo.holder.toLowerCase() === holder.toLowerCase());
    const pick = retired ? matches.find((echo) => !echo.alive) : matches.find((echo) => echo.alive);
    return pick?.tokenId ?? pick?.holder ?? holder;
  };
  const isRetired = (row: Entry) => {
    if (row.kind === "death") return true;
    const holder = row.holder.toLowerCase();
    return known.has(holder) && !living.has(holder);
  };
  useEffect(() => {
    seen.current = newest;
  }, [newest]);

  return (
    <section className={compact ? "tape-panel" : "panel-block"}>
      <header className="block-head">
        <h2>{title}</h2>
        <span>{rows.length}</span>
      </header>
      <div className={compact ? "table-scroll" : "table-scroll tape-window"}>
        <table className="tape">
          <thead>
            <tr>
              <th>UTC</th>
              <th>Broker</th>
              <th>Action</th>
              <th>Market</th>
              <th className="num">Size</th>
              {compact ? null : <th className="col-note">Note</th>}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={compact ? 5 : 6} className="empty">Quiet.</td>
              </tr>
            ) : visible.map((row, index) => {
              const retired = isRetired(row);
              return (
              <tr key={row.id} className={`${index === 0 && flash ? "is-new" : ""} ${row.kind === "death" ? "is-death" : ""}`.trim() || undefined} data-kind={row.kind}>
                <td className="mono" data-label="UTC">{clock(row.at)}</td>
                <td data-label="Broker">
                  <span className="tape-broker">
                    <span className={retired ? "tape-face dead" : "tape-face live"}>
                      <img
                        className="tape-mark"
                        alt=""
                        width={26}
                        height={30}
                        decoding="async"
                        loading="lazy"
                        src={`/api/mimiq/${seedFor(row.holder, retired)}/mark.webp?retired=${retired ? 1 : 0}&w=64`}
                      />
                    </span>
                    <span>
                      <Link href={`/mimiq/${row.holder}`}>{callSign(row.holder)}</Link>
                    </span>
                  </span>
                </td>
                <td data-label="Action"><span className={`pill pill-${row.kind}${row.kind === "death" ? " pill-recycle" : ""}`}>{ACTION[row.kind]}</span></td>
                <td className="mono" data-label="Market">{row.tokenSymbol}</td>
                <td className="num mono" data-label="Size">{row.amount ?? "—"}</td>
                {compact ? null : <td className="col-note" data-label="Log" title={row.reason}>{logLine(row, callSign(row.holder))}</td>}
              </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {compact && rows.length > 8 ? (
        <button className="tape-more" type="button" onClick={() => setExpanded((value) => !value)}>
          {expanded ? "Show less" : "Show more"}
        </button>
      ) : null}
    </section>
  );
}
