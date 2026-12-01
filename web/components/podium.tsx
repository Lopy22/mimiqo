"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { EchoPortrait } from "@/components/echo-portrait";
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
  const [burst, setBurst] = useState(!reduce);

  useEffect(() => {
    const tick = () => setClock(untilMidnight(Date.now()));
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (reduce) return;
    const timer = window.setTimeout(() => setBurst(false), 2600);
    return () => window.clearTimeout(timer);
  }, [reduce]);

  if (winners.length === 0) {
    return <p className="glass rounded-2xl px-4 py-8 text-sm text-muted-foreground">No Echo finished the day alive, in profit, and with a trade. There is nothing to pay.</p>;
  }

  return (
    <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-[#070b12] px-3 py-8 sm:px-6">
      <div className="spotlight spotlight-left" aria-hidden />
      <div className="spotlight spotlight-mid" aria-hidden />
      <div className="spotlight spotlight-right" aria-hidden />
      {burst ? (
        <div className="confetti" aria-hidden>
          {Array.from({ length: 28 }, (_, index) => (
            <i key={index} style={{ left: `${(index * 37) % 100}%`, animationDelay: `${(index % 8) * 0.08}s`, background: index % 3 === 0 ? "#d6ff4a" : index % 3 === 1 ? "#3de0ff" : "#ffd56a" }} />
          ))}
        </div>
      ) : null}
      <p className="relative z-10 text-center text-[11px] tracking-[0.28em] text-[#ffd56a] uppercase">Next podium · 00:00 UTC · {clock}</p>
      <ol className="relative z-10 mt-6 grid items-end gap-3 sm:grid-cols-3">
        {winners.map((winner) => (
          <motion.li
            key={winner.holder}
            className={winner.rank === 1 ? "order-1 sm:order-2" : winner.rank === 2 ? "order-2 sm:order-1" : "order-3"}
            initial={reduce ? false : { opacity: 0, y: 80 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 120, damping: 14, delay: 0.15 + winner.rank * 0.12 }}
          >
            <Link href={`/echo/${winner.holder}`} className={`podium-card rank-${winner.rank}`}>
              <span className={`rank-medal rank-medal-${winner.rank}`}>{place[winner.rank]}</span>
              <div className="mx-auto mt-3 aspect-square w-36 overflow-hidden rounded-xl border border-white/10 sm:w-40">
                <EchoPortrait echo={{ holder: winner.holder, alive: true, dayPnlHype: winner.dayPnlHype }} />
              </div>
              <h3 className="font-heading mt-3 text-4xl leading-none">{winner.name}</h3>
              <p className="mt-2 text-lg text-[#d6ff4a]">{winner.dayPnlHype}</p>
              <p className="mt-1 text-xs tracking-wide text-muted-foreground">
                {winner.percentLabel} · {winner.tradeCount} {winner.tradeCount === 1 ? "trade" : "trades"}
              </p>
            </Link>
          </motion.li>
        ))}
      </ol>
    </div>
  );
}
