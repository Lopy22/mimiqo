"use client";

import { useRef, type MouseEvent } from "react";
import Link from "next/link";
import { useReducedMotion } from "framer-motion";
import { EchoSigil } from "@/components/echo-sigil";
import { useLive } from "@/components/live-provider";
import { Meter } from "@/components/meter";
import { hypeFill } from "@/lib/avatar";
import { rankOf } from "@/lib/rank";
import { shortAddress, type EchoProfile } from "@/lib/present";

export function EchoCard({ echo }: { echo: EchoProfile }) {
  const reduce = useReducedMotion();
  const face = useRef<HTMLAnchorElement>(null);
  const { pulse } = useLive();
  const rank = rankOf(echo);
  const hit = pulse?.holder === echo.holder && pulse.id;
  const returning = hit && (pulse?.kind === "copy_buy" || pulse?.kind === "copy_sell");

  function magnet(event: MouseEvent<HTMLAnchorElement>) {
    if (reduce || !face.current) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const box = face.current.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width - 0.5;
    const y = (event.clientY - box.top) / box.height - 0.5;
    face.current.style.transform = `translate(${x * 8}px, ${y * 6}px)`;
  }

  return (
    <Link
      ref={face}
      href={`/echo/${echo.holder}`}
      onMouseMove={magnet}
      onMouseLeave={() => {
        if (face.current) face.current.style.transform = "";
      }}
      className={`echo-card group relative block overflow-hidden ${returning ? "is-return" : ""} ${echo.alive ? "" : "is-flat"}`}
    >
      <div className="relative aspect-[5/4] border-b border-[rgba(62,224,195,0.14)]">
        <EchoSigil echo={echo} />
        <span className="absolute top-3 left-3 font-mono text-[10px] tracking-[0.16em] text-[#9af6e4] uppercase">{rank.name}</span>
        <span className={`absolute top-3 right-3 font-mono text-[10px] tracking-[0.16em] uppercase ${echo.alive ? "text-[#3ee0c3]" : "text-[#ff5c45]"}`}>
          {echo.alive ? "Live" : "Flat"}
        </span>
      </div>
      <div className="space-y-3 p-4">
        <div className="flex items-end justify-between gap-2">
          <div>
            <h3 className="text-2xl leading-none font-medium tracking-tight">{echo.name}</h3>
            <p className="mt-1 font-mono text-[11px] text-[#8aa39c]">{shortAddress(echo.holder)}</p>
          </div>
          <p className="font-mono text-sm text-[#f0b429] tabular-nums">{echo.dayPnlHype}</p>
        </div>
        <Meter label="Return" value={echo.alive ? 0.72 : 0.06} caption={echo.alive ? "Copying" : "Flatline"} tone={echo.alive ? "lime" : "danger"} />
        <Meter label="HYPE" value={hypeFill(echo.hypeBalance)} caption={echo.hypeBalance} tone="cyan" />
        <p className="text-sm leading-5 text-[#9fb0aa]">{echo.summary}</p>
      </div>
    </Link>
  );
}
