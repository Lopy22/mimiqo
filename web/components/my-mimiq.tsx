"use client";

import { EchoSearch } from "@/components/echo-search";
import { MembershipCard } from "@/components/membership-card";
import { useLive } from "@/components/live-provider";

const RULES = [
  ["Activate", "$50 of $MIMQ. One broker per wallet, ever."],
  ["On duty", "20% of the broker’s HYPE, at least $1, capped at 2% of the pool."],
  ["Retire", "Only after a sale or transfer leaves under $10. A price drop does not."],
];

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
          <span>{book.echoes.length}</span>
        </header>
        <div className="card-grid">
          {book.echoes.map((echo) => (
            <MembershipCard key={echo.holder} echo={echo} />
          ))}
        </div>
      </section>
    </div>
  );
}
