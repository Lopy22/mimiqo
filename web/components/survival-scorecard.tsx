"use client";

import Link from "next/link";
import { PrizeBar } from "@/components/prize-bar";
import { formatUsdApprox, withUsdLabel } from "@/lib/amounts";
import { useLive } from "@/components/live-provider";

export function SurvivalScorecard() {
  const live = useLive();
  const symbol = live.book.nativeSymbol ?? "ETH";
  const card = live.book.scorecard;
  const alive = card?.livingCount ?? live.living;
  const dead = card?.deadCount ?? live.book.echoes.filter((echo) => !echo.alive).length;
  const recycled = card?.recycledLabel ?? `0 ${symbol}`;
  const fees = card?.feesLabel ?? `0 ${symbol}`;
  const feeAmount = fees.replace(new RegExp(`\\s*${symbol}$`), "");
  const ethUsd = live.book.ethUsd ?? live.book.nativeUsd;
  const feeUsd = formatUsdApprox(card?.totalFeesCollected ?? live.book.stats?.totalFeesCollected ?? 0, ethUsd);
  const recycledUsd = withUsdLabel(recycled, ethUsd);
  const status = live.sample ? `Sample · ${live.book.chainName}` : `Live · ${live.book.chainName}`;

  return (
    <section className="home-hero" aria-label="Mimiqo survival">
      <div className="home-hero-top">
        <div>
          <p className="live-pill">
            <i className={live.sample ? "dot sample" : "dot live"} />
            {status}
          </p>
          <h1>
            <span>Your wallet trades.</span>{" "}
            <span>Your Mimiq fights to survive.</span>
          </h1>
          <p className="hero-hook">
            Hold $MIMIQ to activate a soulbound Mimiq that auto-copies trades into its own wallet. Sell or transfer, and it dies—feeding the survivors.
          </p>
        </div>
        <div className="hero-actions">
          <Link className="btn btn-primary" href="/me#activate">Activate Mimiq</Link>
          <Link className="btn btn-ghost" href="/#how-it-works">How it works</Link>
        </div>
      </div>
      <div className="hero-metrics">
        <div>
          <span>Alive</span>
          <strong>{alive}</strong>
        </div>
        <div>
          <span>Dead</span>
          <strong>{dead}</strong>
          <em>{recycledUsd} fed to survivors</em>
        </div>
        <div>
          <span>Fees collected</span>
          <strong className="stat-split"><b>{feeAmount}</b><i>{symbol}</i></strong>
          {feeUsd ? <em>{feeUsd}</em> : null}
        </div>
      </div>
      <PrizeBar />
    </section>
  );
}
