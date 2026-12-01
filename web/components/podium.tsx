"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { EchoSigil } from "@/components/echo-sigil";
import type { Winner } from "@/lib/present";

const place = ["", "1st", "2nd", "3rd"];

function untilMidnight(now: number): string {
  const date = new Date(now);
  const next = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + 1);
  const left = Math.max(0, next - now);
  const hours = Math.floor(left / 3_600_000);
  const minutes = Math.floor((left % 3_600_000) / 60_000);
  const seconds = Math.floor((left % 60_000) / 1000);
  return [hours, minutes, seconds].map((part) => String(part).padStart(2, "0")).join(":");
}

export function Podium({ winners }: { winners: Winner[] }) {
  const reduce = useReducedMotion();
  const [clock, setClock] = useState("--:--:--");

  useEffect(() => {
    const tick = () => setClock(untilMidnight(Date.now()));
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, []);

  if (winners.length === 0) {
    return <p className="glass rounded-2xl px-4 py-8 text-sm text-muted-foreground">No Echo finished the day alive, in profit, and with a trade. There is nothing to pay.</p>;
  }

  return (
    <div className="panel px-3 py-5 sm:px-5">
      <div className="mb-4 grid h-52 grid-cols-3 items-end gap-3">
        {winners.map((winner) => (
          <div key={winner.holder} className="flex h-full flex-col justify-end">
            <div className={winner.rank === 1 ? "h-40" : winner.rank === 2 ? "h-28" : "h-24"}>
              <EchoSigil echo={{ holder: winner.holder, alive: true, dayPnlHype: winner.dayPnlHype, tradeCount: winner.tradeCount }} />
            </div>
            <div className="h-3 rounded-t bg-[#3ee0c3]/40 shadow-[0_0_18px_#3ee0c3]" />
          </div>
        ))}
      </div>
      <p className="font-mono text-[11px] tracking-[0.18em] text-[#f0b429] uppercase">Next payout · 00:00 UTC · {clock}</p>
      <ol className="mt-4 grid gap-3">
        {winners.map((winner) => (
          <motion.li
            key={winner.holder}
            initial={reduce ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: winner.rank * 0.06 }}
          >
            <Link href={`/echo/${winner.holder}`} className="grid grid-cols-[4.5rem_1fr] items-center gap-3 border border-[rgba(62,224,195,0.16)] bg-[#071016] p-2 sm:grid-cols-[6rem_1fr_auto]">
              <span className="aspect-square overflow-hidden">
                <EchoSigil echo={{ holder: winner.holder, alive: true, dayPnlHype: winner.dayPnlHype, tradeCount: winner.tradeCount }} />
              </span>
              <span>
                <span className="font-mono text-[10px] tracking-[0.16em] text-[#8aa39c] uppercase">{place[winner.rank]}</span>
                <span className="mt-1 block text-xl font-medium">{winner.name}</span>
                <span className="font-mono text-xs text-[#9fb0aa]">{winner.percentLabel} · {winner.tradeCount} {winner.tradeCount === 1 ? "trade" : "trades"}</span>
              </span>
              <span className="hidden font-mono text-lg text-[#3ee0c3] tabular-nums sm:block">{winner.dayPnlHype}</span>
            </Link>
          </motion.li>
        ))}
      </ol>
    </div>
  );
}
