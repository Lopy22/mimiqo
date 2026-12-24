"use client";

import Link from "next/link";
import { useLive } from "@/components/live-provider";

function cell(label: string, value: string, hint: string) {
  return (
    <div className="score-cell">
      <span>{label}</span>
      <strong className="tick" key={value}>{value}</strong>
      <em>{hint}</em>
    </div>
  );
}

export function SurvivalScorecard() {
  const live = useLive();
  const symbol = live.book.nativeSymbol ?? "ETH";
  const card = live.book.scorecard;
  const living = card?.livingCount ?? live.living;
  const dead = card?.deadCount ?? live.book.echoes.filter((echo) => !echo.alive).length;
  const recycled = card?.recycledLabel ?? `0.0000 ${symbol}`;
  const fees = card?.feesLabel ?? `0.0000 ${symbol}`;
  const split = card
    ? `${card.livingPoolLabel} living · ${card.treasuryLabel} treasury`
    : `0.0000 ${symbol} living · 0.0000 ${symbol} treasury`;
  const avg = card?.avgLivingLabel ?? `0.0000 ${symbol}`;
  const total = card?.totalLivingLabel ?? `0.0000 ${symbol}`;
  const block = live.block === null ? "—" : live.block.toLocaleString("en-US");
  const status = live.sample ? "Sample book" : "Engine live";

  return (
    <section className="scorecard" aria-label="Live survival scorecard">
      <header className="score-head">
        <div>
          <p className="eyebrow">{live.book.chainName} · chain {live.book.chainId}</p>
          <h1>Paper hands feed diamond hands.</h1>
          <p className="hero-copy">
            Living Mimiqs copy their holder. When a holder dumps $MIMQ under $10, that Mimiq dies and its {symbol} is recycled to the survivors.
          </p>
          <div className="hero-actions">
            <Link className="btn btn-primary" href="/me#activate">Activate Mimiq</Link>
            <Link className="btn btn-ghost" href="/docs">Read the rules</Link>
          </div>
        </div>
        <p className="score-status">
          <span>{status}</span>
          <strong>{block}</strong>
          <em>{live.blockLive ? "Live block" : live.sample ? "Waiting for chain" : "Engine block"}</em>
        </p>
      </header>
      <div className="score-grid">
        {cell("Living Mimiqs", String(living), "On duty right now")}
        {cell("Dead / burned", String(dead), "Killed so far")}
        {cell(`${symbol} recycled`, recycled, "Swept from the dead")}
        {cell("Trade fees", fees, split)}
        {cell("Avg living balance", avg, `${total} across survivors`)}
      </div>
    </section>
  );
}
