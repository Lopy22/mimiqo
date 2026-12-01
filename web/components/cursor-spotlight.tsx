"use client";

import { useEffect } from "react";
import { useReducedMotion } from "framer-motion";

export function CursorSpotlight() {
  const reduce = useReducedMotion();
  useEffect(() => {
    if (reduce) return;
    const root = document.documentElement;
    const move = (event: PointerEvent) => {
      root.style.setProperty("--mx", `${event.clientX}px`);
      root.style.setProperty("--my", `${event.clientY}px`);
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, [reduce]);
  if (reduce) return null;
  return <div className="cursor-spot" aria-hidden />;
}
