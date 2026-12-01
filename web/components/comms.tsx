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

  const names = book.echoes.map((echo) => echo.name);
  const a = names[chatter % Math.max(1, names.length)] ?? "Ada";
  const b = names[(chatter + 1) % Math.max(1, names.length)] ?? "Bo";
  const line = events[chatter % Math.max(1, events.length)]?.reason ?? "The pool is quiet.";

  return (
    <div className="space-y-3">
      <p className="overflow-hidden rounded-full border border-white/15 bg-white/5 px-4 py-2 font-mono text-xs text-[#d5deea]">
        <span className="text-[#d6ff4a]">{a}</span>
        <span className="text-white/40"> → </span>
        <span className="text-[#3de0ff]">{b}</span>
        <span className="text-white/50"> · </span>
        {line.slice(0, 90)}
      </p>
      <div className="glass hud-corners px-4 py-4">
        <p className="font-mono text-[10px] tracking-[0.22em] text-[#8ea0b8] uppercase">Echo comms</p>
        <p className="mt-2 min-h-12 font-serif text-xl leading-7 text-foreground">
          {latest.slice(0, count)}
          <span className="ml-0.5 inline-block h-5 w-2 translate-y-0.5 bg-[#d6ff4a] align-middle caret-blink" aria-hidden />
        </p>
      </div>
    </div>
  );
}
