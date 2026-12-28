"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { MimiqDetail } from "@/components/mimiq-detail";
import { Sigil } from "@/components/sigil";
import { useLive } from "@/components/live-provider";
import { withUsdLabel } from "@/lib/amounts";
import { MimiqBalance, mimiqHeldLabel } from "@/components/mimiq-balance";
import { latestKill, lifeKey } from "@/lib/arena";
import { callSign } from "@/lib/broker";
import { type EchoProfile } from "@/lib/present";

type Filter = "all" | "alive" | "dead";

function parseSigned(label: string | undefined): number {
  if (!label) return 0;
  const value = Number(label.replace(/[^0-9.-]/g, ""));
  return Number.isFinite(value) ? value : 0;
}

function gridPercent(echo: EchoProfile): string {
  if (!echo.alive) return "Swept";
  const value = parseSigned(echo.percentLabel);
  if (value === 0) return "0.0%";
  const text = `${Math.abs(value).toFixed(1)}%`;
  return value > 0 ? `+${text}` : `-${text}`;
}

function pnlClass(echo: EchoProfile): string {
  if (!echo.alive) return "pnl-down";
  const value = parseSigned(echo.percentLabel);
  if (value > 0) return "pnl-up";
  if (value < 0) return "pnl-down";
  return "pnl-flat";
}

export function HoldingsBoard() {
  const { book } = useLive();
  const [filter, setFilter] = useState<Filter>("all");
  const [openKey, setOpenKey] = useState<string | null>(null);
  const alive = book.echoes.filter((echo) => echo.alive);
  const dead = book.echoes.filter((echo) => !echo.alive);
  const rows = useMemo(() => {
    if (filter === "alive") return alive;
    if (filter === "dead") return dead;
    return [...alive, ...dead];
  }, [alive, dead, filter]);
  const selected = rows.find((echo) => lifeKey(echo) === openKey)
    ?? book.echoes.find((echo) => lifeKey(echo) === openKey)
    ?? null;
  const kill = latestKill(book);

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
      {kill ? (
        <button className="latest-kill" type="button" onClick={() => setOpenKey(lifeKey(kill.echo))}>
          <span className="latest-kill-mark">
            <Sigil address={kill.echo.holder} seed={kill.echo.tokenId ?? kill.echo.holder} salt={`kill-${kill.echo.tokenId ?? kill.echo.holder}`} retired size={42} />
          </span>
          <span>
            <strong>Latest Kill</strong>
            <em>{callSign(kill.echo.holder)} died{kill.at ? ` · ${kill.at}` : ""}</em>
          </span>
          <b>{withUsdLabel(kill.swept, book.ethUsd ?? book.nativeUsd)} fed to survivors</b>
        </button>
      ) : null}
      {rows.length === 0 && filter !== "all" ? (
        <div className="empty-live">
          <p>{emptyCopy}</p>
          <Link className="btn btn-primary" href="/me#activate">Activate Mimiq</Link>
        </div>
      ) : (
        <div className="mimiq-grid">
          {rows.map((echo) => {
            const seed = echo.tokenId ?? echo.holder;
            return (
              <button
                key={lifeKey(echo)}
                type="button"
                className={echo.alive ? "mimiq-cell is-alive" : "mimiq-cell is-dead"}
                onClick={() => setOpenKey(lifeKey(echo))}
                aria-label={`${callSign(echo.holder)} ${echo.alive ? "alive" : "dead"} ${mimiqHeldLabel(echo, book.nativeSymbol ?? "ETH")} ${gridPercent(echo)}`}
              >
                <span className="mimiq-cell-id">{callSign(echo.holder)}</span>
                <span className={echo.alive ? "mimiq-face alive lg" : "mimiq-face dead lg"}>
                  <Sigil address={echo.holder} seed={seed} salt={seed} retired={!echo.alive} size={112} />
                  {echo.alive ? <i className="life-dot live" /> : null}
                </span>
                <MimiqBalance echo={echo} symbol={book.nativeSymbol ?? "ETH"} ethUsd={book.ethUsd ?? book.nativeUsd} compact />
                <span className={`mimiq-cell-pnl ${pnlClass(echo)}`}>
                  {gridPercent(echo)}
                </span>
              </button>
            );
          })}
        </div>
      )}
      {filter !== "dead" ? (
        <Link className="mimiq-cta-strip" href="/me#activate">
          Activate your Mimiq →
        </Link>
      ) : null}
      {selected ? <MimiqDetail book={book} echo={selected} onClose={() => setOpenKey(null)} /> : null}
    </section>
  );
}
