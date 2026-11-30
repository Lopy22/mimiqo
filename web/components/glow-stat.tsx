"use client";

import { useEffect, useState } from "react";
import { useReducedMotion } from "framer-motion";

export function GlowStat({ value, label, hint }: { value: number; label: string; hint: string }) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(reduce ? value : 0);

  useEffect(() => {
    if (reduce) {
      setShown(value);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / 720);
      const eased = 1 - (1 - t) ** 3;
      setShown(Math.round(value * eased));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [reduce, value]);

  return (
    <article className="glass hud-corners px-4 py-4">
      <p className="glow-num font-heading text-5xl leading-none text-[#d6ff4a] tabular-nums">{shown}</p>
      <h2 className="mt-2 text-sm font-semibold tracking-wide text-foreground">{label}</h2>
      <p className="mt-1 text-xs leading-5 text-muted-foreground">{hint}</p>
    </article>
  );
}
