"use client";

import dynamic from "next/dynamic";
import { Comms } from "@/components/comms";
import { DecisionList } from "@/components/decision-list";
import { EchoCard } from "@/components/echo-card";
import { useLive } from "@/components/live-provider";

const EchoArena = dynamic(() => import("@/components/echo-arena"), {
  ssr: false,
  loading: () => <div className="hero-fallback h-[70svh] w-full" />,
});

export function HomeStage() {
  const live = useLive();
  return (
    <div className="space-y-10">
      <EchoArena />
      <section className="grid gap-3 sm:grid-cols-3">
        <article className="glass px-4 py-3">
          <p className="glow-num font-heading text-4xl text-[#d6ff4a] tabular-nums">{live.hypeCopied.toFixed(2)}</p>
          <p className="font-mono text-[10px] tracking-[0.16em] text-muted-foreground uppercase">HYPE copied</p>
        </article>
        <article className="glass px-4 py-3">
          <p className="glow-num font-heading text-4xl text-[#3de0ff] tabular-nums">{live.living}</p>
          <p className="font-mono text-[10px] tracking-[0.16em] text-muted-foreground uppercase">Echoes hunting</p>
        </article>
        <article className="glass px-4 py-3">
          <p className="glow-num font-heading text-4xl text-[#ffd56a] tabular-nums">{live.fees.toFixed(2)}</p>
          <p className="font-mono text-[10px] tracking-[0.16em] text-muted-foreground uppercase">Fees shared</p>
        </article>
      </section>
      <Comms />
      <section className="space-y-4">
        <div className="flex items-end justify-between gap-3">
          <h2 className="font-heading text-4xl leading-none">Roster</h2>
          <p className="font-mono text-[10px] tracking-[0.16em] text-muted-foreground uppercase">Living portraits</p>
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
          <p className="font-mono text-[10px] tracking-[0.16em] text-muted-foreground uppercase">Newest first</p>
        </div>
        <DecisionList />
      </section>
    </div>
  );
}
