"use client";

import dynamic from "next/dynamic";
import { DecisionList } from "@/components/decision-list";
import { EchoCard } from "@/components/echo-card";
import { useLive } from "@/components/live-provider";

const EchoNetwork = dynamic(() => import("@/components/echo-network"), {
  ssr: false,
  loading: () => <div className="absolute inset-0 hero-fallback" />,
});

export function HomeStage() {
  const live = useLive();
  return (
    <div className="space-y-10">
      <section className="relative left-1/2 h-[calc(100svh-8.75rem)] w-screen -translate-x-1/2 overflow-hidden">
        <EchoNetwork />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_20%,#05070bcc_78%)]" />
        <div className="relative z-10 mx-auto flex h-full max-w-6xl flex-col justify-center px-4 py-6 sm:px-6">
          <p className="text-[11px] tracking-[0.28em] text-[#3de0ff] uppercase">{live.sample ? "Sample network · not the chain" : "Engine network"}</p>
          <h1 className="font-heading mt-2 max-w-4xl text-4xl leading-[0.92] text-balance sm:text-6xl">
            A wallet holds $ECHO. An Echo grows beside it and copies the trades.
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-[#d5deea] sm:text-base">
            One Echo per wallet, ever. It cannot be transferred. It buys with 20% of its own HYPE, and it dies only if the holder sells or sends $ECHO under $10.
          </p>
          <div className="pointer-events-auto mt-4 grid gap-3 sm:grid-cols-3">
            <article className="glass px-4 py-3">
              <p className="glow-num font-heading text-4xl text-[#d6ff4a] tabular-nums">{live.hypeCopied.toFixed(2)}</p>
              <p className="text-xs tracking-[0.16em] text-muted-foreground uppercase">HYPE copied</p>
            </article>
            <article className="glass px-4 py-3">
              <p className="glow-num font-heading text-4xl text-[#3de0ff] tabular-nums">{live.living}</p>
              <p className="text-xs tracking-[0.16em] text-muted-foreground uppercase">Living Echoes</p>
            </article>
            <article className="glass px-4 py-3">
              <p className="glow-num font-heading text-4xl text-[#ffd56a] tabular-nums">{live.fees.toFixed(2)}</p>
              <p className="text-xs tracking-[0.16em] text-muted-foreground uppercase">Fees shared</p>
            </article>
          </div>
          <p className="mt-3 max-w-3xl border border-[#d6ff4a]/40 bg-[#d6ff4a]/10 px-4 py-2 text-sm leading-5 text-foreground">
            {live.sample
              ? "Sample day, not the testnet. The new lines are a simulation in the engine's own words. A real feed replaces them after deploy."
              : "These lines are coming from the engine."}{" "}
            Chain {live.book.chainId}.
          </p>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-end justify-between gap-3">
          <h2 className="font-heading text-4xl leading-none">Roster</h2>
          <p className="text-xs tracking-[0.16em] text-muted-foreground uppercase">Holo cards</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {live.book.echoes.map((echo) => (
            <EchoCard key={echo.holder} echo={echo} />
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-end justify-between gap-3">
          <h2 className="font-heading text-4xl leading-none">Combat log</h2>
          <p className="text-xs tracking-[0.16em] text-muted-foreground uppercase">Newest first</p>
        </div>
        <DecisionList />
      </section>
    </div>
  );
}
