"use client";

import dynamic from "next/dynamic";
import { motion, useReducedMotion } from "framer-motion";
import { Comms } from "@/components/comms";
import { DecisionList } from "@/components/decision-list";
import { EchoCard } from "@/components/echo-card";
import { EchoKeys } from "@/components/echo-keys";
import { useLive } from "@/components/live-provider";

const EchoArena = dynamic(() => import("@/components/echo-arena"), {
  ssr: false,
  loading: () => <div className="hero-fallback h-[70svh] w-full" />,
});

const LINE = "KELP  ·  DRIFT  ·  GLASS  ·  20% of the bag  ·  one Echo, ever  ·  soulbound  ·  dies only if you sell under $10  ·  ";

function Stat({ label, value, angle, leds }: { label: string; value: string; angle: number; leds: number }) {
  return (
    <article className="clay flex items-center gap-4 px-4 py-4">
      <div className="dial shrink-0" aria-hidden>
        <i style={{ transform: `rotate(${angle}deg)` }} />
      </div>
      <div className="screen min-w-0 flex-1 px-3 py-3">
        <p className="text-glow font-mono text-3xl tabular-nums">{value}</p>
        <p className="mt-1 font-mono text-[10px] tracking-[0.16em] text-muted-foreground uppercase">{label}</p>
        <div className="led-track mt-3">
          {Array.from({ length: 12 }, (_, index) => (
            <i key={index} data-on={index < leds} />
          ))}
        </div>
      </div>
    </article>
  );
}

function Reveal({ children, className }: { children: React.ReactNode; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.section
      className={className}
      initial={reduce ? false : { opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ type: "spring", stiffness: 70, damping: 18 }}
    >
      {children}
    </motion.section>
  );
}

export function HomeStage() {
  const live = useLive();
  return (
    <div className="space-y-16">
      <section className="pt-4 pb-2">
        <p className="font-mono text-[11px] tracking-[0.24em] text-[#8ea0b8] uppercase">Agent online · Elysium testnet · $ECHO</p>
        <h1 className="font-heading mt-4 max-w-4xl text-6xl leading-[0.88] font-medium text-balance sm:text-8xl">Copy the trade.</h1>
        <p className="font-heading mt-1 max-w-4xl text-5xl leading-[0.9] font-medium text-white/35 italic sm:text-7xl">The Echo keeps it.</p>
        <p className="mt-6 max-w-xl text-lg leading-8 text-muted-foreground">
          One Echo per wallet, ever. It cannot be transferred. It buys with 20% of its own HYPE, and it dies only if the holder sells or sends $ECHO under $10.
        </p>
        <div className="mt-8">
          <EchoKeys />
        </div>
        <div className="marquee-fade mt-8">
          <p className="ticker-track font-mono text-[11px] tracking-[0.22em] text-[#9fb0c4] uppercase">{LINE.repeat(2)}</p>
        </div>
      </section>
      <EchoArena />
      <Reveal className="grid gap-4 sm:grid-cols-3">
        <Stat label="HYPE copied" value={live.hypeCopied.toFixed(2)} angle={Math.min(280, live.hypeCopied * 12)} leds={Math.min(12, Math.round(live.hypeCopied))} />
        <Stat label="Echoes hunting" value={String(live.living)} angle={live.living * 40} leds={Math.min(12, live.living * 3)} />
        <Stat label="Fees shared" value={live.fees.toFixed(2)} angle={Math.min(280, live.fees * 18)} leds={Math.min(12, Math.round(live.fees))} />
      </Reveal>
      <Reveal>
        <Comms />
      </Reveal>
      <Reveal className="space-y-5">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="font-mono text-[10px] tracking-[0.2em] text-[#8ea0b8] uppercase">The floor</p>
            <h2 className="font-heading text-5xl leading-none">Roster</h2>
          </div>
          <p className="font-heading text-2xl text-white/30 italic">Living portraits</p>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          {live.book.echoes.map((echo) => (
            <EchoCard key={echo.holder} echo={echo} />
          ))}
        </div>
      </Reveal>
      <Reveal className="space-y-5">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="font-mono text-[10px] tracking-[0.2em] text-[#8ea0b8] uppercase">Decisions</p>
            <h2 className="font-heading text-5xl leading-none">Combat log</h2>
          </div>
          <p className="font-heading text-2xl text-white/30 italic">Newest first</p>
        </div>
        <DecisionList />
      </Reveal>
    </div>
  );
}
