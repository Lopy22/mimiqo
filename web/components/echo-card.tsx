"use client";

import { useRef, type MouseEvent } from "react";
import Link from "next/link";
import { useReducedMotion } from "framer-motion";
import { ClaySpill } from "@/components/clay-spill";
import { EchoPortrait } from "@/components/echo-portrait";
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
  const shatter = hit && pulse?.kind === "death";
  const born = hit && pulse?.kind === "spawn";
  const rain = pulse?.kind === "claim" && echo.alive;

  function tilt(event: MouseEvent<HTMLAnchorElement>) {
    if (reduce || !face.current) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const box = face.current.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width - 0.5;
    const y = (event.clientY - box.top) / box.height - 0.5;
    face.current.style.setProperty("--card-x", `${(x + 0.5) * 100}%`);
    face.current.style.setProperty("--card-y", `${(y + 0.5) * 100}%`);
    face.current.style.transform = `rotateY(${x * 10}deg) rotateX(${-y * 8}deg) translateY(-10px)`;
  }

  return (
    <div className="relative overflow-visible">
    <ClaySpill color={rank.color} alive={echo.alive} pop={Boolean(born)} />
    <Link
      ref={face}
      href={`/echo/${echo.holder}`}
      onMouseMove={tilt}
      onMouseLeave={() => {
        if (face.current) face.current.style.transform = "";
      }}
      className={`echo-card holo hud-corners group relative block overflow-hidden ${shatter ? "is-shatter" : ""} ${born ? "is-born" : ""}`}
      style={{ ["--rank" as string]: rank.color }}
    >
      <div className={`echo-breathe relative aspect-[5/4] overflow-hidden border-b border-white/10 ${echo.alive ? "" : "opacity-80"}`}>
        <EchoPortrait echo={echo} />
        <span className="holo-frame" aria-hidden />
        <span className="foil-sheen" aria-hidden />
        <span className={`absolute top-3 left-3 rank-badge`} style={{ color: "#10140c", background: rank.color, boxShadow: `0 0 16px ${rank.color}` }}>
          {rank.name}
        </span>
        <span className={`absolute top-3 right-3 rank-badge ${echo.alive ? "rank-badge-live" : "rank-badge-dead"}`}>{echo.alive ? "Alive" : "Dead"}</span>
      </div>
      {rain ? (
        <span className="gold-rain" aria-hidden>
          {Array.from({ length: 14 }, (_, index) => (
            <i key={`${pulse?.id}-${index}`} style={{ left: `${(index * 7) % 100}%`, animationDelay: `${index * 0.05}s` }} />
          ))}
        </span>
      ) : null}
      <div className="space-y-3 p-4">
        <div className="flex items-end justify-between gap-2">
          <div>
            <h3 className="font-heading text-3xl leading-none">{echo.name}</h3>
            <p className="mt-1 font-mono text-[11px] text-muted-foreground">{shortAddress(echo.holder)}</p>
          </div>
          <p className="font-mono text-[10px] tracking-[0.16em] uppercase" style={{ color: rank.color }}>{rank.name}</p>
        </div>
        <Meter label="Signal" value={echo.alive ? 1 : 0.08} caption={echo.alive ? "Copying" : "Lost"} tone={echo.alive ? "lime" : "danger"} />
        <Meter label="HYPE" value={hypeFill(echo.hypeBalance)} caption={echo.hypeBalance} tone="cyan" />
        <p className="text-sm leading-5 text-muted-foreground">{echo.summary}</p>
      </div>
    </Link>
    </div>
  );
}
