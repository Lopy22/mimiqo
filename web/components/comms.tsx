"use client";

import { useEffect, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { useAtmosphere } from "@/components/atmosphere";
import { useLive } from "@/components/live-provider";

export function Comms() {
  const { events, book } = useLive();
  const { blip } = useAtmosphere();
  const reduce = useReducedMotion();
  const latest = events[0]?.reason ?? "Waiting for the first word from an Echo.";
  const [count, setCount] = useState(reduce ? latest.length : 0);
  const [chatter, setChatter] = useState(0);

  useEffect(() => {
    if (reduce) {
      setCount(latest.length);
      return;
    }
    blip();
    setCount(0);
    const timer = window.setInterval(() => {
      setCount((value) => (value >= latest.length ? value : value + 1));
    }, 18);
    return () => window.clearInterval(timer);
  }, [latest, reduce, blip]);

  useEffect(() => {
    const timer = window.setInterval(() => setChatter((value) => value + 1), 4000);
    return () => window.clearInterval(timer);
  }, []);

  const line = events[chatter % Math.max(1, events.length)];
  const name = line?.name ?? book.echoes[0]?.name ?? "Echo";

  return (
    <div className="panel px-4 py-4">
      <p className="font-mono text-[10px] tracking-[0.18em] text-[#8aa39c] uppercase">Return delay</p>
      <p className="mt-2 min-h-12 font-mono text-sm leading-6 text-[#d7fff6]">
        <span className="text-[#f0b429]">{name}</span>
        <span className="text-[#8aa39c]"> · </span>
        {latest.slice(0, count)}
        <span className="ml-0.5 inline-block h-4 w-1.5 translate-y-0.5 bg-[#3ee0c3] align-middle caret-blink" aria-hidden />
      </p>
    </div>
  );
}
