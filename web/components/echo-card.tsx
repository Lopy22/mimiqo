"use client";

import { useState, type MouseEvent } from "react";
import Link from "next/link";
import { useReducedMotion } from "framer-motion";
import { EchoSigil } from "@/components/echo-sigil";
import { rankOf } from "@/lib/rank";
import { shortAddress, type EchoProfile } from "@/lib/present";

export function EchoCard({ echo }: { echo: EchoProfile }) {
  const reduce = useReducedMotion();
  const [hot, setHot] = useState(false);
  const [spot, setSpot] = useState({ x: 50, y: 30 });
  const rank = rankOf(echo);

  function move(event: MouseEvent<HTMLAnchorElement>) {
    if (reduce) return;
    const box = event.currentTarget.getBoundingClientRect();
    const nx = (event.clientX - box.left) / box.width - 0.5;
    const ny = (event.clientY - box.top) / box.height - 0.5;
    const angle = Math.atan2(ny, nx) * (180 / Math.PI);
    event.currentTarget.style.setProperty("--ang", `${angle + 110}deg`);
    setSpot({ x: (nx + 0.5) * 100, y: (ny + 0.5) * 100 });
    event.currentTarget.style.transform = `rotateY(${nx * 16}deg) rotateX(${-ny * 12}deg) translateY(-10px)`;
    setHot(true);
  }

  return (
    <Link
      href={`/mimiq/${echo.holder}`}
      onMouseMove={move}
      onMouseLeave={(event) => {
        setHot(false);
        event.currentTarget.style.transform = "";
      }}
      className={`loot group relative block ${echo.alive ? "" : "loot-dead"} ${hot ? "is-hot" : ""}`}
      style={{ ["--tier" as string]: rank.color, ["--mx" as string]: `${spot.x}%`, ["--my" as string]: `${spot.y}%` }}
    >
      <span className="loot-foil" aria-hidden />
      <span className="absolute top-3 left-3 z-10 rounded-full px-2 py-1 font-mono text-[10px] tracking-[0.16em] text-[#04120f] uppercase" style={{ background: rank.color }}>
        {rank.name}
      </span>
      <span className={`absolute top-3 right-3 z-10 font-mono text-[10px] tracking-[0.16em] uppercase ${echo.alive ? "text-[#d7fff6]" : "text-[#ffb0a4]"}`}>
        {echo.alive ? "Live" : "Dead"}
      </span>
      <div className="relative aspect-square">
        <EchoSigil echo={echo} hot={hot} />
      </div>
      <div className="relative z-10 space-y-2 px-4 pt-1 pb-4">
        <div className="flex items-end justify-between gap-3">
          <h3 className="text-3xl leading-none font-medium tracking-tight">{echo.name}</h3>
          <p className="font-mono text-sm text-[#ffd56a] tabular-nums">{echo.dayPnlHype}</p>
        </div>
        <p className="font-mono text-[11px] text-[#8aa39c]">{shortAddress(echo.holder)}</p>
        <div className="grid grid-cols-3 gap-2 border-t border-white/10 pt-2 font-mono text-[10px] tracking-wide text-[#c9ddd8] uppercase">
          <span>{echo.tradeCount} returns</span>
          <span>{echo.percentLabel}</span>
          <span className="text-right">{echo.hypeBalance}</span>
        </div>
      </div>
    </Link>
  );
}
