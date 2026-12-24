"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Sigil } from "@/components/sigil";
import { useLive } from "@/components/live-provider";
import { callSign } from "@/lib/broker";
import { shortAddress, type Book, type EchoProfile } from "@/lib/present";

type Filter = "all" | "alive" | "dead";

function parseSigned(label: string | undefined): number {
  if (!label) return 0;
  const value = Number(label.replace(/[^0-9.-]/g, ""));
  return Number.isFinite(value) ? value : 0;
}

function isZeroNative(label: string | undefined): boolean {
  return parseSigned(label) === 0;
}

function pnlTone(amount: number): string {
  if (amount > 0) return "pnl-up";
  if (amount < 0) return "pnl-down";
  return "pnl-flat";
}

function signedNative(label: string): string {
  const value = parseSigned(label);
  const trimmed = label.trim();
  if (value > 0 && !trimmed.startsWith("+")) return `+${trimmed}`;
  return trimmed;
}

function signedPercent(label: string): string {
  const value = parseSigned(label);
  if (value > 0 && !label.trim().startsWith("+")) return `+${label.trim()}`;
  return label.trim() || "0%";
}

function tokenHue(symbol: string): number {
  let hash = 0;
  for (const ch of symbol) hash = (hash * 33 + ch.charCodeAt(0)) >>> 0;
  return hash % 360;
}

function recycledLabel(book: Book, echo: EchoProfile, symbol: string): string | null {
  const death = book.entries.find(
    (entry) => entry.kind === "death" && entry.holder.toLowerCase() === echo.holder.toLowerCase() && entry.amount,
  );
  if (!death?.amount) return null;
  const amount = death.amount.includes(symbol) ? death.amount : `${death.amount} ${symbol}`;
  return `Recycled ${amount}`;
}

export function HoldingsBoard() {
  const router = useRouter();
  const { book } = useLive();
  const symbol = book.nativeSymbol ?? "ETH";
  const [filter, setFilter] = useState<Filter>("all");
  const alive = book.echoes.filter((echo) => echo.alive);
  const dead = book.echoes.filter((echo) => !echo.alive);
  const rows = useMemo(() => {
    if (filter === "alive") return alive;
    if (filter === "dead") return dead;
    return [...alive, ...dead];
  }, [alive, dead, filter]);

  const emptyCopy =
    filter === "dead"
      ? "No dead Mimiqs yet."
      : filter === "alive"
        ? "No living Mimiqs yet."
        : "No Mimiqs activated yet.";

  return (
    <section className="mimiq-board">
      <header className="mimiq-board-head">
        <h2>Mimiqs</h2>
        <div className="seg" role="tablist" aria-label="Filter Mimiqs">
          {([
            ["all", `All (${book.echoes.length})`],
            ["alive", `Alive (${alive.length})`],
            ["dead", `Dead (${dead.length})`],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={filter === id}
              className={filter === id ? "seg-btn on" : "seg-btn"}
              onClick={() => setFilter(id)}
            >
              {label}
            </button>
          ))}
        </div>
      </header>
      {rows.length === 0 ? (
        <div className="empty-live">
          <p>{emptyCopy}</p>
          <Link className="btn btn-primary" href="/me#activate">Activate Mimiq</Link>
        </div>
      ) : (
        <div className="mimiq-table-wrap">
          <table className="mimiq-table">
            <thead>
              <tr>
                <th>Mimiq</th>
                <th>Status</th>
                <th className="num">PnL</th>
                <th className="num">{symbol}</th>
                <th>Bags</th>
                <th className="num">Trades</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((echo) => (
                <MimiqRow
                  key={`${echo.tokenId ?? echo.holder}-${echo.alive ? "alive" : "dead"}`}
                  echo={echo}
                  symbol={symbol}
                  recycled={echo.alive ? null : recycledLabel(book, echo, symbol)}
                  onOpen={() => router.push(`/mimiq/${echo.holder}?life=${encodeURIComponent(echo.tokenId ?? (echo.alive ? "alive" : "dead"))}`)}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function MimiqRow({
  echo,
  symbol,
  recycled,
  onOpen,
}: {
  echo: EchoProfile;
  symbol: string;
  recycled: string | null;
  onOpen: () => void;
}) {
  const balance = echo.nativeBalance ?? echo.hypeBalance;
  const pnl = parseSigned(echo.dayPnlHype);
  const seed = echo.tokenId ?? echo.holder;
  return (
    <tr
      className={echo.alive ? "is-alive" : "is-dead"}
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onOpen();
        }
      }}
    >
      <td>
        <span className="mimiq-id">
          <span className={echo.alive ? "mimiq-face alive" : "mimiq-face dead"}>
            <Sigil address={echo.holder} seed={seed} salt={seed} retired={!echo.alive} size={48} />
          </span>
          <span>
            <strong>{callSign(echo.holder)}</strong>
            <em>{shortAddress(echo.holder)}</em>
          </span>
        </span>
      </td>
      <td>
        <span className={echo.alive ? "status-pill alive" : "status-pill dead"}>
          <i />
          {echo.alive ? "Alive" : "Dead"}
        </span>
      </td>
      <td className="num">
        <span className={`pnl-pill ${echo.alive ? pnlTone(pnl) : "pnl-flat"}`}>
          <strong>{signedNative(echo.dayPnlHype)}</strong>
          <em>{echo.alive ? signedPercent(echo.percentLabel) : recycled ?? signedPercent(echo.percentLabel)}</em>
        </span>
      </td>
      <td className="num mono">
        {echo.alive ? balance : isZeroNative(balance) ? "Swept" : balance}
      </td>
      <td>
        {echo.alive ? (
          echo.positions.length === 0 ? (
            <span className="bag-pill muted">{symbol}</span>
          ) : (
            <span className="bag-row">
              {echo.positions.map((position) => (
                <span className="bag-pill" key={position.symbol} title={position.valueHype}>
                  <i style={{ background: `hsl(${tokenHue(position.symbol)} 72% 58%)` }} />
                  {position.symbol}
                </span>
              ))}
            </span>
          )
        ) : (
          <span className="bag-empty">—</span>
        )}
      </td>
      <td className="num mono">{echo.tradeCount}</td>
    </tr>
  );
}
