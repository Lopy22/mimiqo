"use client";

import Link from "next/link";
import { Comms } from "@/components/comms";
import { DecisionList } from "@/components/decision-list";
import { EchoCard } from "@/components/echo-card";
import { ResonanceChamber } from "@/components/resonance-chamber";
import { useLive } from "@/components/live-provider";

export function HomeStage() {
  const live = useLive();
  return (
    <div className="space-y-12">
      <section className="pt-2">
        <p className="font-mono text-[11px] tracking-[0.22em] text-[#3ee0c3] uppercase">Chain 99801 · copy signal</p>
        <h1 className="mt-3 max-w-3xl text-4xl leading-[1.05] font-medium tracking-tight text-balance sm:text-6xl">
          A trade goes out. A quieter one comes back.
        </h1>
        <p className="mt-4 max-w-xl text-base leading-7 text-[#9fb0aa]">
          One Echo per wallet. It mirrors the holder with 20% of its own HYPE, a beat later. If the holder sells or sends $ECHO under $10, the return flatlines.
        </p>
        <Link href="/me" className="resonate mt-6 inline-flex">
          Tune a wallet
        </Link>
      </section>
      <ResonanceChamber />
      <section className="grid gap-3 sm:grid-cols-3">
        <Readout label="HYPE returned" value={live.hypeCopied.toFixed(2)} />
        <Readout label="Signals alive" value={String(live.living)} />
        <Readout label="Fees shared" value={live.fees.toFixed(2)} />
      </section>
      <Comms />
      <section className="space-y-4">
        <div className="flex items-end justify-between gap-3">
          <h2 className="text-2xl font-medium tracking-tight">Signals</h2>
          <p className="font-mono text-[10px] tracking-[0.16em] text-[#8aa39c] uppercase">Each trace is that Echo</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {live.book.echoes.map((echo) => (
            <EchoCard key={echo.holder} echo={echo} />
          ))}
        </div>
      </section>
      <section className="space-y-4">
        <div className="flex items-end justify-between gap-3">
          <h2 className="text-2xl font-medium tracking-tight">Returns</h2>
          <p className="font-mono text-[10px] tracking-[0.16em] text-[#8aa39c] uppercase">Newest first</p>
        </div>
        <DecisionList />
      </section>
    </div>
  );
}

function Readout({ label, value }: { label: string; value: string }) {
  return (
    <article className="panel px-4 py-4">
      <p className="font-mono text-3xl text-[#3ee0c3] tabular-nums">{value}</p>
      <p className="mt-1 font-mono text-[10px] tracking-[0.16em] text-[#8aa39c] uppercase">{label}</p>
      <span className="mt-3 block h-px w-full bg-[linear-gradient(90deg,#3ee0c3,transparent)]" />
    </article>
  );
}
