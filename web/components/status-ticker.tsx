"use client";

import { useEffect, useState } from "react";
import { useLive } from "@/components/live-provider";

function payoutClock(now = Date.now()): string {
  const date = new Date(now);
  const next = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + 1);
  const left = Math.max(0, next - now);
  const hours = Math.floor(left / 3_600_000);
  const minutes = Math.floor((left % 3_600_000) / 60_000);
  const seconds = Math.floor((left % 60_000) / 1000);
  return [hours, minutes, seconds].map((part) => String(part).padStart(2, "0")).join(":");
}

export function StatusTicker() {
  const live = useLive();
  const [clock, setClock] = useState("--:--:--");
  const [cycle, setCycle] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => {
      setClock(payoutClock());
      setCycle(Math.floor(Date.now() / 86_400_000));
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, []);
  const line = live.events
    .slice(0, 10)
    .map((event) => `${event.name} · ${event.tokenSymbol} · ${event.reason}`)
    .join("     ◆     ");

  return (
    <div className="relative z-20 border-b border-[rgba(62,224,195,0.12)] bg-[#071016]">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2 font-mono text-[11px] tracking-[0.12em] text-[#9fb8b2] uppercase sm:px-6">
        <span className="text-glow inline-flex items-center gap-2">
          <span className="pulse-dot" aria-hidden />
          {live.sample ? "Sample stream" : "Online"}
        </span>
        <span>
          Cycle {cycle ?? "—"} · next payout in {clock}
        </span>
        <span>{live.living} Echoes hunting</span>
        <span>Block {live.block === null ? "—" : live.block.toLocaleString("en-US")} {live.blockLive ? "live" : "sim"}</span>
        <span>Latency {live.latencyMs === null ? "—" : `${live.latencyMs} ms`}</span>
        <span className="text-[#3ee0c3]">{live.hypeCopied.toFixed(2)} HYPE copied</span>
        <span>{live.living} living</span>
        <span className="text-[#f0b429]">{live.fees.toFixed(2)} fees</span>
      </div>
      <p className="sr-only" aria-live="polite">
        {live.sample ? "Sample, not the chain. " : ""}
        {live.pulse?.reason ?? "Waiting for the next decision."}
      </p>
      <div className="ticker-wrap border-t border-white/5" aria-hidden>
        <div className="ticker-track">{line}     ◆     {line}</div>
      </div>
    </div>
  );
}
