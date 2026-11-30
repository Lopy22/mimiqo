"use client";

import { useRef, type MouseEvent } from "react";
import Link from "next/link";
import { useReducedMotion } from "framer-motion";
import { EchoMark } from "@/components/echo-mark";
import { Meter } from "@/components/meter";
import { hypeFill, traitsFromAddress } from "@/lib/avatar";
import { shortAddress, type EchoProfile } from "@/lib/present";

export function EchoCard({ echo }: { echo: EchoProfile }) {
  const reduce = useReducedMotion();
  const face = useRef<HTMLAnchorElement>(null);
  const traits = traitsFromAddress(echo.holder);

  function tilt(event: MouseEvent<HTMLAnchorElement>) {
    if (reduce || !face.current) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const box = face.current.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width - 0.5;
    const y = (event.clientY - box.top) / box.height - 0.5;
    face.current.style.transform = `rotateY(${x * 9}deg) rotateX(${-y * 8}deg) translateY(-4px)`;
  }

  function reset() {
    if (face.current) face.current.style.transform = "";
  }

  return (
    <Link
      ref={face}
      href={`/echo/${echo.holder}`}
      onMouseMove={tilt}
      onMouseLeave={reset}
      className="echo-card glass hud-corners group block overflow-hidden"
    >
      <div className="relative aspect-[5/4] overflow-hidden border-b border-white/10">
        <EchoMark address={echo.holder} alive={echo.alive} />
        <span className={`absolute top-3 left-3 rank-badge ${echo.alive ? "rank-badge-live" : "rank-badge-dead"}`}>
          {echo.alive ? "Alive" : "Dead"}
        </span>
        {traits ? <span className="absolute top-3 right-3 text-[10px] tracking-[0.18em] text-[#d5e6da]/80 uppercase">{traits.tide}</span> : null}
      </div>
      <div className="space-y-3 p-4">
        <div>
          <h3 className="font-heading text-3xl leading-none">{echo.name}</h3>
          <p className="mt-1 font-mono text-[11px] text-muted-foreground">{shortAddress(echo.holder)}</p>
        </div>
        <Meter
          label="Signal"
          value={echo.alive ? 1 : 0.08}
          caption={echo.alive ? "Copying" : "Lost"}
          tone={echo.alive ? "lime" : "danger"}
        />
        <Meter label="HYPE" value={hypeFill(echo.hypeBalance)} caption={echo.hypeBalance} tone="cyan" />
        <p className="text-sm leading-5 text-muted-foreground">{echo.summary}</p>
      </div>
    </Link>
  );
}
