"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { Comms } from "@/components/comms";
import { DecisionList } from "@/components/decision-list";
import { EchoCard } from "@/components/echo-card";
import { EchoSigil } from "@/components/echo-sigil";
import { ResonanceChamber } from "@/components/resonance-chamber";
import { useLive } from "@/components/live-provider";
import { rankOf } from "@/lib/rank";
import type { EchoProfile } from "@/lib/present";

const STUDIES: EchoProfile[] = [
  { holder: "0x5c5c5c5c5c5c5c5c5c5c5c5c5c5c5c5c5c5c5c5c", name: "Fifth", echoWallet: "—", alive: true, spawnedAt: "0", hypeBalance: "3.20 HYPE", echoValueUsd: "80", positions: [], dayPnlHype: "9.40 HYPE", tradeCount: 8, percentLabel: "18%", summary: "" },
  { holder: "0x7e7e7e7e7e7e7e7e7e7e7e7e7e7e7e7e7e7e7e7e", name: "Seventh", echoWallet: "—", alive: true, spawnedAt: "0", hypeBalance: "0.40 HYPE", echoValueUsd: "12", positions: [], dayPnlHype: "0.20 HYPE", tradeCount: 1, percentLabel: "2%", summary: "" },
];

export function HomeStage() {
  const live = useLive();
  const reduce = useReducedMotion();
  const lead = live.book.echoes.find((echo) => echo.alive) ?? live.book.echoes[0];
  const vault = [...live.book.echoes, ...STUDIES].slice(0, 6);
  return (
    <div className="space-y-16">
      <section className="hero-bleed relative left-1/2 min-h-[88svh] w-screen -translate-x-1/2 overflow-hidden">
        <HeroField />
        <div className="relative z-10 mx-auto grid min-h-[88svh] max-w-6xl items-center gap-6 px-4 py-10 sm:px-6 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="order-2 lg:order-1">
            <p className="font-mono text-[11px] tracking-[0.22em] text-[#3ee0c3] uppercase">Chain 99801 · the return</p>
            <h1 className="mt-4 text-5xl leading-[0.92] font-medium tracking-tight text-balance sm:text-7xl">
              {["The signal leaves.", "The Echo brings it home."].map((line) => (
                <span key={line} className="block">
                  {line.split(" ").map((word, index) => (
                    <motion.span
                      key={word}
                      className="mr-[0.28em] inline-block"
                      initial={reduce ? false : { opacity: 0, y: 28 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.08 + index * 0.07, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                    >
                      {word}
                    </motion.span>
                  ))}
                </span>
              ))}
            </h1>
            <motion.p
              className="mt-5 max-w-xl text-lg leading-8 text-[#c5ddd6]"
              initial={reduce ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15, duration: 0.5 }}
            >
              One relic per wallet. It answers every trade with 20% of its own HYPE, a beat later and a shade quieter. Under $10 held, the core cracks.
            </motion.p>
            <motion.div initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }}>
              <Link href="/me" className="resonate mt-8 inline-flex text-base">
                Tune a wallet
              </Link>
            </motion.div>
          </div>
          {lead ? (
            <div className="relative order-1 mx-auto h-[46svh] w-full max-w-[520px] bg-transparent sm:h-[520px] lg:order-2">
              <EchoSigil echo={lead} hot rays />
              <p className="absolute bottom-6 left-6 font-mono text-xs tracking-[0.16em] text-white uppercase">{lead.name} · {rankOf(lead).name}</p>
            </div>
          ) : null}
        </div>
      </section>
      <ResonanceChamber />
      <section className="grid gap-3 sm:grid-cols-3">
        <Readout label="HYPE returned" value={live.hypeCopied} seed="0x1010101010101010101010101010101010101010" />
        <Readout label="Signals alive" value={live.living} seed="0x2020202020202020202020202020202020202020" />
        <Readout label="Fees shared" value={live.fees} seed="0x3030303030303030303030303030303030303030" />
      </section>
      <Comms />
      <section id="vault" className="space-y-4">
        <div className="flex items-end justify-between gap-3">
          <h2 className="text-3xl font-medium tracking-tight">The vault</h2>
          <p className="font-mono text-[10px] tracking-[0.16em] text-[#8aa39c] uppercase">Six seeds, six relics</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {vault.map((echo) => (
            <EchoCard key={echo.holder} echo={echo} />
          ))}
        </div>
      </section>
      <section className="space-y-4">
        <h2 className="text-3xl font-medium tracking-tight">Returns</h2>
        <DecisionList />
      </section>
    </div>
  );
}

function Readout({ label, value, seed }: { label: string; value: number; seed: string }) {
  const shown = useCount(value);
  return (
    <article className="panel relative h-44 overflow-hidden px-4 py-4">
      <div className="pointer-events-none absolute inset-0 opacity-80">
        <EchoSigil echo={{ holder: seed, alive: true, tradeCount: 4, dayPnlHype: "3" }} lite className="h-full w-full" />
      </div>
      <p className="relative font-mono text-4xl text-[#3ee0c3] tabular-nums">{shown.toFixed(label === "Signals alive" ? 0 : 2)}</p>
      <p className="relative mt-1 font-mono text-[10px] tracking-[0.16em] text-[#8aa39c] uppercase">{label}</p>
    </article>
  );
}

function useCount(target: number) {
  const reduce = useReducedMotion();
  const [value, setValue] = useState(reduce ? target : 0);
  useEffect(() => {
    if (reduce) {
      setValue(target);
      return;
    }
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 900);
      setValue(target * (1 - (1 - t) ** 3));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [reduce, target]);
  return value;
}

function Spark({ value }: { value: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const width = canvas.clientWidth || 200;
    const height = 64;
    canvas.width = width * 2;
    canvas.height = height * 2;
    ctx.scale(2, 2);
    ctx.clearRect(0, 0, width, height);
    ctx.strokeStyle = "#3ee0c3";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x < width; x += 3) {
      const y = height * 0.55 + Math.sin(x * 0.08 + value) * 12 + Math.sin(x * 0.21) * 6;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }, [value]);
  return <canvas ref={ref} className="pointer-events-none absolute inset-x-0 bottom-0 h-16 w-full opacity-70" aria-hidden />;
}

function HeroField() {
  const ref = useRef<HTMLCanvasElement>(null);
  const reduce = useReducedMotion();
  const pointer = useRef({ x: 0.6, y: 0.4 });
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const move = (event: PointerEvent) => {
      pointer.current = { x: event.clientX / window.innerWidth, y: event.clientY / window.innerHeight };
    };
    window.addEventListener("pointermove", move);
    let frame = 0;
    const draw = (now: number) => {
      const width = canvas.clientWidth || 1200;
      const height = canvas.clientHeight || 700;
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(width * ratio);
      canvas.height = Math.floor(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      const wash = ctx.createLinearGradient(0, 0, width, height);
      wash.addColorStop(0, "#071810");
      wash.addColorStop(0.5, "#07141c");
      wash.addColorStop(1, "#1a0e08");
      ctx.fillStyle = wash;
      ctx.fillRect(0, 0, width, height);
      const glow = ctx.createRadialGradient(pointer.current.x * width, pointer.current.y * height, 20, pointer.current.x * width, pointer.current.y * height, 420);
      glow.addColorStop(0, "rgba(62,224,195,0.28)");
      glow.addColorStop(1, "transparent");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, height);
      ctx.lineWidth = 3;
      ctx.strokeStyle = "rgba(62,224,195,0.85)";
      ctx.shadowColor = "#3ee0c3";
      ctx.shadowBlur = 16;
      ctx.beginPath();
      const bend = (pointer.current.y - 0.5) * 80;
      for (let x = 0; x <= width; x += 6) {
        const y = height * 0.62 + Math.sin(x * 0.01 + now / 600) * 36 + Math.sin(x * 0.004) * bend;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.strokeStyle = "rgba(240,180,41,0.7)";
      ctx.shadowColor = "#f0b429";
      ctx.beginPath();
      for (let x = 0; x <= width; x += 6) {
        const y = height * 0.62 + Math.sin(x * 0.01 + now / 600 - 0.8) * 22;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.shadowBlur = 0;
      if (!reduce) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", move);
    };
  }, [reduce]);
  return <canvas ref={ref} className="absolute inset-0 h-full w-full" aria-hidden />;
}
