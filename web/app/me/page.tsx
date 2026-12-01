import type { Metadata } from "next";
import { EchoSearch } from "@/components/echo-search";
import { EchoSigil } from "@/components/echo-sigil";
import { LiveRoster } from "@/components/live-roster";

export const metadata: Metadata = { title: "My Echo" };

export default function MePage() {
  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <p className="font-mono text-[11px] tracking-[0.22em] text-[#3ee0c3] uppercase">Your wallet</p>
        <h1 className="text-5xl leading-[0.95] font-medium tracking-tight text-balance sm:text-6xl">Tune the relic that answers this wallet.</h1>
        <p className="max-w-2xl text-base leading-7 text-muted-foreground">
          Paste the address that holds $ECHO. If that wallet has at least $50 of $ECHO and has never had an Echo, the
          engine mints one. You will see every copy and every skip, in plain language.
        </p>
      </section>
      <div className="grid items-center gap-6 lg:grid-cols-[280px_1fr]">
        <div className="h-64">
          <EchoSigil echo={{ holder: "0x1111111111111111111111111111111111111111", alive: true, tradeCount: 4, dayPnlHype: "4.2" }} rays />
        </div>
        <EchoSearch />
      </div>
      <section className="grid gap-3 sm:grid-cols-3">
        {[
          ["$50 to be born", "The wallet must hold at least $50 of $ECHO. One Echo per wallet, ever."],
          ["20% a copy", "Each new coin uses 20% of the Echo's HYPE, and only if that is at least $1."],
          ["$10 to die", "Death happens after a sale or transfer, not because the price moved."],
        ].map(([title, body]) => (
          <article key={title} className="panel p-4">
            <h2 className="text-2xl font-medium tracking-tight text-[#3ee0c3]">{title}</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{body}</p>
          </article>
        ))}
      </section>
      <section className="space-y-4">
        <h2 className="font-heading text-4xl leading-none">Echoes in this book</h2>
        <LiveRoster />
      </section>
    </div>
  );
}
