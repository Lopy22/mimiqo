"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { useLive } from "@/components/live-provider";
import { EchoSigil } from "@/components/echo-sigil";
import { Button } from "@/components/ui/button";
import { kindLabel, shortAddress, type Entry, type Kind } from "@/lib/present";

const filters: { id: "all" | Kind; label: string }[] = [
  { id: "all", label: "All" },
  { id: "copy_buy", label: "Buys" },
  { id: "copy_sell", label: "Sales" },
  { id: "skip", label: "Skips" },
  { id: "death", label: "Deaths" },
];

function code(kind: Kind): string {
  switch (kind) {
    case "copy_buy":
      return "BUY";
    case "copy_sell":
      return "SELL";
    case "skip":
      return "SKIP";
    case "spawn":
      return "BORN";
    case "death":
      return "DEAD";
    case "hold":
      return "HOLD";
    case "claim":
      return "FEE";
  }
}

function nodeColor(kind: Kind): string {
  if (kind === "copy_buy" || kind === "spawn" || kind === "claim") return "#3ee0c3";
  if (kind === "copy_sell") return "#f0b429";
  if (kind === "death") return "#ff5c45";
  return "#8aa39c";
}

function minuteOf(at: string): string {
  return new Date(at).toLocaleString("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "UTC" });
}

export function DecisionList({ holder, linked = true }: { holder?: string; linked?: boolean }) {
  const reduce = useReducedMotion();
  const { events, pulse, sample } = useLive();
  const [filter, setFilter] = useState<(typeof filters)[number]["id"]>("all");
  const scoped = useMemo(
    () => (holder ? events.filter((entry) => entry.holder.toLowerCase() === holder.toLowerCase()) : events),
    [events, holder],
  );
  const shown = useMemo(
    () => (filter === "all" ? scoped : scoped.filter((entry) => entry.kind === filter)),
    [filter, scoped],
  );

  return (
    <div id={holder ? undefined : "feed"} className="space-y-4">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter the feed">
        {filters.map((item) => (
          <Button key={item.id} type="button" size="sm" variant={filter === item.id ? "default" : "outline"} onClick={() => setFilter(item.id)} aria-pressed={filter === item.id}>
            {item.label}
          </Button>
        ))}
        <span className="ml-auto text-[11px] tracking-[0.16em] text-[#ffd56a] uppercase">{sample ? "Sample log" : "Engine log"}</span>
      </div>
      {shown.length === 0 ? (
        <p className="panel rounded-xl px-4 py-8 text-sm text-muted-foreground">Nothing in this pile. Try another filter, or wait for the next decision.</p>
      ) : (
        <ol className="relative space-y-3 pl-10" aria-live="polite">
          <span className="pointer-events-none absolute top-2 bottom-2 left-[15px] w-px bg-[#1d4a44]" aria-hidden />
          <span className="pointer-events-none absolute top-2 bottom-2 left-[14px] w-[3px] bg-[#3ee0c3] opacity-80 shadow-[0_0_16px_#3ee0c3]" aria-hidden />
          {shown.map((entry: Entry, index) => {
            const fresh = index === 0;
            const justIn = pulse?.id === entry.id;
            const stamp = minuteOf(entry.at);
            const previous = index > 0 ? minuteOf(shown[index - 1].at) : "";
            const color = nodeColor(entry.kind);
            return (
              <motion.li
                key={entry.id}
                className="relative"
                initial={reduce ? false : { opacity: 0, x: -28 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.4, delay: fresh ? 0 : Math.min(index * 0.03, 0.24), ease: [0.16, 1, 0.3, 1] }}
              >
                {stamp !== previous ? (
                  <p className="mb-2 font-mono text-[10px] tracking-[0.18em] text-[#f0b429] uppercase">{stamp} UTC</p>
                ) : null}
                <span
                  className={`absolute top-5 -left-[29px] rounded-full border-2 border-[#07141c] ${fresh ? "h-5 w-5" : "h-3.5 w-3.5"}`}
                  style={{ background: color, boxShadow: fresh ? `0 0 18px 4px ${color}` : `0 0 12px ${color}` }}
                  aria-hidden
                />
                <div
                  className={`panel flex items-start gap-3 p-3 ${fresh ? "feed-live" : ""}`}
                  style={fresh ? { background: "linear-gradient(102deg, rgba(62,224,195,0.66) 0%, rgba(62,224,195,0.3) 34%, rgba(240,180,41,0.36) 70%, #12302c 100%)" } : undefined}
                >
                  <div className="h-14 w-14 shrink-0 overflow-hidden">
                    <EchoSigil echo={{ holder: entry.holder, alive: entry.kind !== "death", tradeCount: 2, dayPnlHype: entry.kind === "death" ? "0" : "2" }} lite className="h-14 w-14" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="feed-code" style={{ color }}>{code(entry.kind)}</span>
                      <span className="text-sm font-semibold">{kindLabel(entry.kind)}</span>
                      <span className="text-sm text-[#f0b429]">{entry.tokenSymbol}</span>
                      {justIn || fresh ? <span className="text-[10px] tracking-[0.18em] text-[#3ee0c3] uppercase">Just in</span> : null}
                      <span className="ml-auto font-mono text-[11px] text-[#8aa39c]">
                        {new Date(entry.at).toLocaleString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23", timeZone: "UTC" })}
                      </span>
                    </div>
                    <p className="mt-1 text-sm leading-6 text-[#d5ebe4]">{entry.reason}</p>
                    <p className="mt-1 text-xs text-[#8aa39c]">
                      {linked && entry.echoWallet.startsWith("0x") ? (
                        <Link className="underline-offset-4 hover:text-[#e7f6f2] hover:underline" href={`/mimiq/${entry.holder}`}>
                          {entry.name} · {shortAddress(entry.holder)}
                        </Link>
                      ) : (
                        <span>
                          {entry.name} · {shortAddress(entry.holder)}
                        </span>
                      )}
                      {entry.amount ? <span> · {entry.amount}</span> : null}
                    </p>
                  </div>
                </div>
              </motion.li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
