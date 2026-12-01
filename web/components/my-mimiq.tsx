"use client";

import { EchoSearch } from "@/components/echo-search";
import { MembershipCard } from "@/components/membership-card";
import { useLive } from "@/components/live-provider";
import type { EchoProfile } from "@/lib/present";

const RULES = [
  ["Activate", "$50 of $MIMQ. One living broker. After it dies, $50 mints a new one."],
  ["On duty", "20% of the broker’s HYPE, at least $1, capped at 2% of the pool."],
  ["Retire", "Only after a sale or transfer leaves under $10. The dead one never comes back."],
];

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
        <h1>Activate your broker.</h1>
        <p className="hero-copy">
          Paste the wallet that holds $MIMQ. If it has never had a broker and holds at least $50, Mimiqo puts one on duty.
        </p>
      </header>
      <EchoSearch />
      <section className="rule-row">
        {RULES.map(([title, body]) => (
          <article key={title}>
            <h2>{title}</h2>
            <p>{body}</p>
          </article>
        ))}
      </section>
      <section className="stack">
        <header className="block-head">
          <h2>Brokers in this book</h2>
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
