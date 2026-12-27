"use client";

import Link from "next/link";
import { ActivatePanel } from "@/components/activate-panel";
import { EchoSearch } from "@/components/echo-search";
import { MembershipCard } from "@/components/membership-card";
import { useLive } from "@/components/live-provider";
import type { EchoProfile } from "@/lib/present";

function rules(symbol: string, minBuy: string) {
  return [
    ["Activate", "Hold $50 of $MIMIQ, paste that wallet address, then click Activate Mimiq. No wallet connection is needed. Buying the coin does not mint a Mimiq."],
    ["Alive", `20% of the Mimiq’s ${symbol}, at least ${minBuy}, capped at 2% of the pool.`],
    ["Dead", "Only after a sale or transfer leaves under $10. The dead one never comes back."],
  ];
}

function currentEchoes(echoes: EchoProfile[]): EchoProfile[] {
  const chosen = new Map<string, EchoProfile>();
  for (const echo of echoes) {
    const key = echo.holder.toLowerCase();
    const previous = chosen.get(key);
    if (!previous || (echo.alive && !previous.alive)) chosen.set(key, echo);
  }
  return [...chosen.values()];
}

export function MyMimiq() {
  const { book } = useLive();
  return (
    <div className="stack">
      <header className="page-head">
        <p className="eyebrow">Your wallet</p>
        <h1>Activate your Mimiq.</h1>
        <p className="hero-copy">
          One living Mimiq per wallet. After it dies, hold $50 of $MIMIQ again and activate a new life. The dead one stays dead.
        </p>
      </header>
      <ActivatePanel />
      <p className="form-hint">
        Daily prizes and pending prize claims are on <Link className="text-link" href="/winners">Winners</Link>.
      </p>
      <EchoSearch />
      <section className="rule-row">
        {rules(book.nativeSymbol ?? "ETH", book.chainId === 763373 ? "$0.05" : "$1").map(([title, body]) => (
          <article key={title}>
            <h2>{title}</h2>
            <p>{body}</p>
          </article>
        ))}
      </section>
      <section className="stack">
        <header className="block-head">
          <h2>Mimiqs in this book</h2>
          <span>{currentEchoes(book.echoes).length}</span>
        </header>
        <div className="card-grid">
          {currentEchoes(book.echoes).map((echo) => (
            <MembershipCard key={echo.tokenId ?? echo.holder} echo={echo} />
          ))}
        </div>
      </section>
    </div>
  );
}
