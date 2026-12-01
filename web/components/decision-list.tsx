"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { useLive } from "@/components/live-provider";
import { EchoSigil } from "@/components/echo-sigil";
import { Sparkline } from "@/components/sparkline";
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

function tone(kind: Kind): string {
  if (kind === "copy_buy" || kind === "spawn" || kind === "claim") return "feed-buy";
  if (kind === "copy_sell") return "feed-sell";
  if (kind === "death") return "feed-dead";
  return "feed-skip";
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
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter the feed">
        {filters.map((item) => (
          <Button key={item.id} type="button" size="sm" variant={filter === item.id ? "default" : "outline"} onClick={() => setFilter(item.id)} aria-pressed={filter === item.id}>
            {item.label}
          </Button>
        ))}
        <span className="ml-auto text-[11px] tracking-[0.16em] text-[#ffd56a] uppercase">{sample ? "Sample log" : "Engine log"}</span>
      </div>
      {shown.length === 0 ? (
        <p className="glass rounded-xl px-4 py-8 text-sm text-muted-foreground">Nothing in this pile. Try another filter, or wait for the next decision.</p>
      ) : (
        <ol className="scanlines space-y-3 overflow-x-hidden" aria-live="polite">
          {shown.map((entry: Entry, index) => {
            const fresh = pulse?.id === entry.id;
            const stamp = new Date(entry.at).toLocaleString("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "UTC" });
            const previous = index > 0 ? new Date(shown[index - 1].at).toLocaleString("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "UTC" }) : "";
            return (
              <motion.li
                key={entry.id}
                className={`feed-card ${tone(entry.kind)} ${fresh ? "feed-flash" : ""}`}
                initial={reduce ? false : { opacity: 0, x: -36, skewX: -8 }}
                animate={{ opacity: 1, x: 0, skewX: 0 }}
                transition={{ duration: 0.38, delay: fresh ? 0 : Math.min(index * 0.03, 0.24), ease: [0.16, 1, 0.3, 1] }}
              >
                {stamp !== previous ? <p className="mb-2 font-mono text-[10px] tracking-[0.18em] text-[#f0b429] uppercase">{stamp} UTC</p> : null}
                <div className="flex items-start gap-3">
                  <div className="h-14 w-14 shrink-0 overflow-hidden">
                    <EchoSigil echo={{ holder: entry.holder, alive: entry.kind !== "death", tradeCount: 2, dayPnlHype: entry.kind === "death" ? "0" : "2" }} lite className="h-14 w-14" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="feed-code">{code(entry.kind)}</span>
                      <span className="text-sm font-semibold">{kindLabel(entry.kind)}</span>
                      <span className="text-sm text-[#d6ff4a]">{entry.tokenSymbol}</span>
                      {fresh ? <span className="text-[10px] tracking-[0.18em] text-[#3de0ff] uppercase">Just in</span> : null}
                      <span className="ml-auto text-[11px] tracking-wide text-muted-foreground">
                        {new Date(entry.at).toLocaleString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23", timeZone: "UTC" })} UTC
                      </span>
                    </div>
                    <p className="mt-2 text-sm leading-6">{entry.reason}</p>
                    <p className="mt-2 text-xs text-muted-foreground">
                      {linked && entry.echoWallet.startsWith("0x") ? (
                        <Link className="underline-offset-4 hover:text-foreground hover:underline" href={`/echo/${entry.holder}`}>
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
                  <Sparkline seed={entry.id + entry.tokenSymbol} hot={entry.kind === "copy_buy" || entry.kind === "copy_sell"} />
                </div>
              </motion.li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
