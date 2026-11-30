"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { EchoMark } from "@/components/echo-mark";
import type { Winner } from "@/lib/present";

const place = ["", "1st", "2nd", "3rd"];

export function Podium({ winners }: { winners: Winner[] }) {
  const reduce = useReducedMotion();
  if (winners.length === 0) {
    return (
      <p className="glass rounded-2xl px-4 py-8 text-sm text-muted-foreground">
        No Echo finished the day alive, in profit, and with a trade. There is nothing to pay.
      </p>
    );
  }

  return (
    <ol className="grid items-end gap-3 sm:grid-cols-3">
      {winners.map((winner) => (
        <motion.li
          key={winner.holder}
          className={winner.rank === 1 ? "order-1 sm:order-2" : winner.rank === 2 ? "order-2 sm:order-1" : "order-3"}
          initial={reduce ? false : { opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: winner.rank * 0.08 }}
        >
          <Link href={`/echo/${winner.holder}`} className={`podium-card rank-${winner.rank}`}>
            <span className={`rank-medal rank-medal-${winner.rank}`}>{place[winner.rank]}</span>
            <div className="mx-auto mt-3 aspect-square w-36 overflow-hidden rounded-xl border border-white/10 sm:w-40">
              <EchoMark address={winner.holder} />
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
  );
}
