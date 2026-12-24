"use client";

import Link from "next/link";
import { useLive } from "@/components/live-provider";

export function SurvivalScorecard() {
  const live = useLive();
  const symbol = live.book.nativeSymbol ?? "ETH";
  const card = live.book.scorecard;
  const alive = card?.livingCount ?? live.living;
  const dead = card?.deadCount ?? live.book.echoes.filter((echo) => !echo.alive).length;
  const recycled = card?.recycledLabel ?? `0 ${symbol}`;
  const fees = card?.feesLabel ?? `0 ${symbol}`;
  const status = live.sample ? `Sample · ${live.book.chainName}` : `Live · ${live.book.chainName}`;

  return (
    <section className="home-hero" aria-label="Mimiqo survival">
      <div className="home-hero-top">
        <div>
          <p className="live-pill">
            <i className={live.sample ? "dot sample" : "dot live"} />
            {status}
          </p>
          <h1>Paper hands feed diamond hands</h1>
        </div>
        <Link className="btn btn-primary" href="/me#activate">Activate Mimiq</Link>
      </div>
      <div className="hero-metrics">
        <div>
          <span>Alive</span>
          <strong>{alive}</strong>
        </div>
        <div>
          <span>Dead</span>
          <strong>{dead}<em> · {recycled}</em></strong>
        </div>
        <div>
          <span>Fees collected</span>
          <strong>{fees}</strong>
        </div>
      </div>
    </section>
  );
}
