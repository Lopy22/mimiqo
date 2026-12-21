"use client";

import { useLive } from "@/components/live-provider";

function cell(label: string, value: string, hint = "\u00a0") {
  return (
    <div className="stat" key={label}>
      <span>{label}</span>
      <strong className="tick" key={value}>{value}</strong>
      <em>{hint}</em>
    </div>
  );
}

export function StatStrip() {
  const live = useLive();
  const symbol = live.book.nativeSymbol ?? "ETH";
  const block = live.block === null ? "—" : live.block.toLocaleString("en-US");
  const latency = live.latencyMs === null ? "—" : `${live.latencyMs} ms`;
  return (
    <section className="stats" aria-label="Live book">
      {cell("Living", String(live.living), live.sample ? "Sample book" : "Engine")}
      {cell(`${symbol} copied`, live.hypeCopied.toFixed(2))}
      {cell("Fees", live.fees.toFixed(2), symbol)}
      {cell("Block", block, live.blockLive ? "Live" : "Sim")}
      {cell("Latency", latency)}
    </section>
  );
}
