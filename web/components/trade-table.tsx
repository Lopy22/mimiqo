"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { callSign } from "@/lib/broker";
import { useLive } from "@/components/live-provider";
import { formatTradeAmount } from "@/lib/amounts";
import { EthUsd } from "@/components/eth-usd";
import { markUrl, type Entry, type Kind } from "@/lib/present";

const ACTION: Record<Kind, string> = {
  copy_buy: "Buy",
  copy_sell: "Sell",
  skip: "Skip",
  spawn: "Activated",
  death: "Died",
  hold: "Hold",
  claim: "Payout",
};

const DRAMA: Kind[] = ["copy_buy", "copy_sell", "death", "claim"];
const ARENA: Kind[] = ["copy_buy", "copy_sell", "spawn", "death", "claim"];

type TapeRow = Entry & { groupCount?: number };

function logLine(row: Entry, sign: string): string {
  if (row.kind === "copy_buy") return `${sign} copied a buy in ${row.tokenSymbol}.`;
  if (row.kind === "copy_sell") return `${sign} copied a sale in ${row.tokenSymbol}.`;
  if (row.kind === "skip") return `${sign} passed on ${row.tokenSymbol}.`;
  if (row.kind === "death") return `${sign} died. Paper hands paid the survivors.`;
  if (row.kind === "spawn") return `${sign} activated.`;
  if (row.kind === "claim") return `${sign} received a payout.`;
  return `${sign} stayed alive.`;
}

function clock(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toISOString().slice(11, 19);
}

export function TradeTable({ rows, title = "Copy tape", compact = false, showUsd = false }: { rows: Entry[]; title?: string; compact?: boolean; showUsd?: boolean }) {
  const { book } = useLive();
  const symbol = book.nativeSymbol ?? "ETH";
  const ethUsd = book.ethUsd ?? book.nativeUsd;
  const [showQuiet, setShowQuiet] = useState(false);
  const [showActivations, setShowActivations] = useState(false);
  const filtered = useMemo(() => {
    const base = showQuiet
      ? rows
      : rows.filter((row) => (showActivations || !compact ? ARENA : DRAMA).includes(row.kind));
    const drama = rows.filter((row) => DRAMA.includes(row.kind));
    const chosen = !showQuiet && compact && drama.length === 0
      ? rows.filter((row) => row.kind === "spawn")
      : base;
    if (!showQuiet) return chosen as TapeRow[];
    const grouped: TapeRow[] = [];
    for (const row of chosen) {
      const last = grouped[grouped.length - 1];
      if (row.kind === "hold" && last?.kind === "hold" && last.tokenSymbol === row.tokenSymbol) {
        last.groupCount = (last.groupCount ?? 1) + 1;
        continue;
      }
      grouped.push({ ...row, groupCount: 1 });
    }
    return grouped;
  }, [compact, rows, showActivations, showQuiet]);
  const newest = filtered[0]?.id;
  const seen = useRef(newest);
  const flash = newest !== seen.current;
  const [expanded, setExpanded] = useState(false);
  const visible = compact && !expanded ? filtered.slice(0, 8) : filtered;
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
        <div className="tape-tools">
          {compact ? (
            <label className="tape-toggle">
              <input type="checkbox" checked={showActivations} onChange={(event) => setShowActivations(event.target.checked)} />
              Show activations
            </label>
          ) : null}
          <label className="tape-toggle">
            <input type="checkbox" checked={showQuiet} onChange={(event) => setShowQuiet(event.target.checked)} />
            Show holds & skips
          </label>
          <span>{filtered.length}</span>
        </div>
      </header>
      <div className="table-scroll">
        <table className="tape">
          <thead>
            <tr>
              <th>UTC</th>
              <th>Mimiq</th>
              <th>Action</th>
              <th>Market</th>
              <th className="num">Size</th>
              {!showQuiet ? null : <th className="col-note">Note</th>}
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 ? (
              <tr>
                <td colSpan={!showQuiet ? 5 : 6} className="empty">Quiet.</td>
              </tr>
            ) : visible.map((row, index) => {
              const retired = isRetired(row);
              const note = row.kind === "hold" || row.kind === "skip" ? row.reason : logLine(row, callSign(row.holder));
              return (
              <tr key={row.id} className={`${index === 0 && flash ? "is-new" : ""} ${row.kind === "death" ? "is-death" : ""}`.trim() || undefined} data-kind={row.kind}>
                <td className="mono" data-label="UTC">
                  {clock(row.at)} UTC
                  {row.tx ? ` · ${row.tx.slice(0, 6)}…${row.tx.slice(-4)}` : ""}
                </td>
                <td data-label="Mimiq">
                  <span className="tape-broker">
                    <span className={retired ? "tape-face dead" : "tape-face live"}>
                      <img
                        className="tape-mark"
                        alt=""
                        width={26}
                        height={30}
                        decoding="async"
                        loading="lazy"
                        src={markUrl(seedFor(row.holder, retired), retired, 64)}
                      />
                    </span>
                    <span>
                      {(row.groupCount ?? 1) > 1 ? "All living" : <Link href={`/mimiq/${row.holder}`}>{callSign(row.holder)}</Link>}
                    </span>
                  </span>
                </td>
                <td data-label="Action"><span className={`pill pill-${row.kind}${row.kind === "death" ? " pill-recycle" : ""}`}>{(row.groupCount ?? 1) > 1 ? `${ACTION[row.kind]} × ${row.groupCount}` : ACTION[row.kind]}</span></td>
                <td className="mono" data-label="Market">{row.tokenSymbol}</td>
                <td className="num mono" data-label="Size">{(row.groupCount ?? 1) > 1 ? "—" : showUsd && row.kind !== "copy_sell" ? <EthUsd label={formatTradeAmount(row, symbol)} ethUsd={ethUsd} /> : formatTradeAmount(row, symbol)}</td>
                {!showQuiet ? null : <td className="col-note" data-label="Log" title={row.reason}>{(row.groupCount ?? 1) > 1 ? `Hold × ${row.groupCount} · ${row.tokenSymbol} — All living holders kept $MIMIQ` : note}</td>}
              </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {compact && filtered.length > 8 ? (
        <button className="tape-more" type="button" onClick={() => setExpanded((value) => !value)}>
          {expanded ? "Show less" : "Show more"}
        </button>
      ) : null}
    </section>
  );
}
