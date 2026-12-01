"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { AssembleRelic } from "@/components/assemble-relic";
import { EchoSearch } from "@/components/echo-search";
import { LiveRoster } from "@/components/live-roster";

const RULES = [
  ["$50 to be born", "The wallet must hold at least $50 of $MIMQ. One Mimiq per wallet, ever."],
  ["20% a copy", "Each new coin uses 20% of the Mimiq's HYPE, and only if that is at least $1."],
  ["$10 to die", "Death happens after a sale or transfer, not because the price moved."],
];

export function MyEchoStage() {
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(Boolean(reduce));
  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <p className="font-mono text-[11px] tracking-[0.22em] text-[#3ee0c3] uppercase">Your wallet</p>
        <h1 className="text-5xl leading-[0.95] font-medium tracking-tight text-balance sm:text-6xl">Tune the relic that answers this wallet.</h1>
        <p className="max-w-2xl text-base leading-7 text-muted-foreground">
          Paste the address that holds $MIMQ. If that wallet has at least $50 of $MIMQ and has never had a Mimiq, the
          engine mints one. You will see every copy and every skip, in plain language.
        </p>
      </section>
      <div id="my-echo" className="grid items-center gap-6 lg:grid-cols-[340px_1fr]">
        <div
          className="h-80"
          style={{
            maskImage: "radial-gradient(ellipse at 50% 52%, #000 70%, transparent 96%)",
            WebkitMaskImage: "radial-gradient(ellipse at 50% 52%, #000 70%, transparent 96%)",
          }}
        >
          <AssembleRelic onDone={() => setOpen(true)} />
        </div>
        <EchoSearch />
      </div>
      <motion.section
        className="grid gap-3 overflow-hidden sm:grid-cols-3"
        initial={false}
        animate={open ? { opacity: 1, y: 0, height: "auto" } : { opacity: 0, y: 24, height: 0 }}
        transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
      >
        {RULES.map(([title, body]) => (
          <article key={title} className="panel p-4">
            <h2 className="text-2xl font-medium tracking-tight text-[#3ee0c3]">{title}</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{body}</p>
          </article>
        ))}
      </motion.section>
      <section className="space-y-4">
        <h2 className="font-heading text-4xl leading-none">Mimiqs in this book</h2>
        <LiveRoster />
      </section>
    </div>
  );
}
