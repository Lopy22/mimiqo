import type { Metadata } from "next";
import { EchoSearch } from "@/components/echo-search";

export const metadata: Metadata = { title: "My Echo" };

export default function MePage() {
  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <p className="text-xs tracking-[0.2em] text-primary uppercase">Your wallet</p>
        <h1 className="font-heading text-4xl text-balance sm:text-5xl">Find the Echo that belongs to a wallet.</h1>
        <p className="max-w-2xl text-base leading-7 text-muted-foreground">
          Paste the address that holds $ECHO. If that wallet has at least $50 of $ECHO and has never had an Echo, the
          engine mints one. You will see every copy and every skip, in plain language.
        </p>
      </section>
      <EchoSearch />
      <section className="grid gap-4 sm:grid-cols-3">
        {[
          ["$50 to be born", "The wallet must hold at least $50 of $ECHO. One Echo per wallet, ever."],
          ["20% a copy", "Each new coin uses 20% of the Echo's HYPE, and only if that is at least $1."],
          ["$10 to die", "Death happens after a sale or transfer, not because the price moved."],
        ].map(([title, body]) => (
          <article key={title} className="rounded-xl border border-border bg-card p-4">
            <h2 className="font-heading text-xl">{title}</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{body}</p>
          </article>
        ))}
      </section>
    </div>
  );
}
