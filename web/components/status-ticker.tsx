"use client";

import { useLive } from "@/components/live-provider";

export function StatusTicker() {
  const live = useLive();
  const line = live.events
    .slice(0, 10)
    .map((event) => `${event.name} · ${event.tokenSymbol} · ${event.reason}`)
    .join("     ◆     ");

  return (
    <div className="relative z-20 border-b border-white/10 bg-[#05070be6] backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2 text-[11px] tracking-[0.14em] text-[#b8f6ff] uppercase sm:px-6">
        <span className="inline-flex items-center gap-2 text-[#d6ff4a]">
          <span className="pulse-dot" aria-hidden />
          {live.sample ? "Sample stream" : "Engine stream"}
        </span>
        <span>Block {live.block === null ? "—" : live.block.toLocaleString("en-US")} {live.blockLive ? "live" : "sim"}</span>
        <span>Latency {live.latencyMs === null ? "—" : `${live.latencyMs} ms`}</span>
        <span className="text-[#d6ff4a]">{live.hypeCopied.toFixed(2)} HYPE copied</span>
        <span>{live.living} living</span>
        <span className="text-[#ffd56a]">{live.fees.toFixed(2)} fees</span>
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
