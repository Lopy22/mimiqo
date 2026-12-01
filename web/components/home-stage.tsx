"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { Comms } from "@/components/comms";
import { DecisionList } from "@/components/decision-list";
import { EchoCard } from "@/components/echo-card";
import { EchoSigil } from "@/components/echo-sigil";
import { ResonanceChamber } from "@/components/resonance-chamber";
import { StatInstruments } from "@/components/stat-instruments";
import { useLive } from "@/components/live-provider";
import { rankOf } from "@/lib/rank";
import type { EchoProfile } from "@/lib/present";

const STUDIES: EchoProfile[] = [
  { holder: "0x5c5c5c5c5c5c5c5c5c5c5c5c5c5c5c5c5c5c5c5c", name: "Fifth", echoWallet: "—", alive: true, spawnedAt: "0", hypeBalance: "3.20 HYPE", echoValueUsd: "80", positions: [], dayPnlHype: "9.40 HYPE", tradeCount: 8, percentLabel: "18%", summary: "" },
  { holder: "0x7e7e7e7e7e7e7e7e7e7e7e7e7e7e7e7e7e7e7e7e", name: "Seventh", echoWallet: "—", alive: true, spawnedAt: "0", hypeBalance: "0.40 HYPE", echoValueUsd: "12", positions: [], dayPnlHype: "0.20 HYPE", tradeCount: 1, percentLabel: "2%", summary: "" },
  { holder: "0xb0b0b0b001b0b0b0b0b0b0b0b0b0b0b0b0b0b0", name: "Ninth", echoWallet: "—", alive: true, spawnedAt: "0", hypeBalance: "2.40 HYPE", echoValueUsd: "60", positions: [], dayPnlHype: "2.80 HYPE", tradeCount: 4, percentLabel: "22%", summary: "" },
  { holder: "0xd0d0d0d002d0d0d0d0d0d0d0d0d0d0d0d0d0d0", name: "Tenth", echoWallet: "—", alive: true, spawnedAt: "0", hypeBalance: "1.10 HYPE", echoValueUsd: "28", positions: [], dayPnlHype: "1.40 HYPE", tradeCount: 3, percentLabel: "16%", summary: "" },
  { holder: "0xe0e0e0e003e0e0e0e0e0e0e0e0e0e0e0e0e0e0", name: "Eleventh", echoWallet: "—", alive: true, spawnedAt: "0", hypeBalance: "0.80 HYPE", echoValueUsd: "20", positions: [], dayPnlHype: "0.60 HYPE", tradeCount: 2, percentLabel: "9%", summary: "" },
];

export function HomeStage() {
  const live = useLive();
  const reduce = useReducedMotion();
  const lead = live.book.echoes.find((echo) => echo.alive) ?? live.book.echoes[0];
  const vault = [...live.book.echoes, ...STUDIES].slice(0, 9);
  return (
    <div className="space-y-10 lg:space-y-12">
      <section className="hero-bleed relative left-1/2 w-screen -translate-x-1/2 overflow-hidden lg:min-h-[88svh]">
        <HeroField />
        <div className="relative z-10 mx-auto grid max-w-6xl items-center gap-1 px-4 py-3 sm:gap-10 sm:px-8 sm:py-10 lg:min-h-[88svh] lg:grid-cols-2 lg:gap-10 lg:px-10">
          <div className="order-1 lg:pr-6">
            <p className="font-mono text-[11px] tracking-[0.22em] text-[#3ee0c3] uppercase">Chain 99801 · the return</p>
            <h1 className="mt-2 text-4xl leading-[0.92] font-medium tracking-tight text-balance sm:mt-4 sm:text-7xl">
              {["The signal leaves.", "The Mimiq brings it home."].map((line) => (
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
              className="mt-2 max-w-xl text-base leading-5 text-[#c5ddd6] sm:mt-5 sm:text-lg sm:leading-8"
              initial={reduce ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15, duration: 0.5 }}
            >
              One relic per wallet. It answers every trade with 20% of its own HYPE, a beat later and a shade quieter. Under $10 held, the core cracks.
            </motion.p>
            <motion.div initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }}>
              <Link href="/me" className="resonate mt-3 inline-flex text-base sm:mt-8">
                Tune a wallet
              </Link>
            </motion.div>
          </div>
          {lead ? (
            <div className="relative order-2 mx-auto -mt-2 w-[64vw] max-w-[270px] sm:mt-0 sm:w-[360px] sm:max-w-none lg:w-[min(32vw,420px)] lg:justify-self-center">
              <div className="h-[58vw] max-h-[240px] w-full sm:h-[420px] sm:max-h-none lg:h-[min(62svh,520px)]">
                <EchoSigil echo={lead} hot rays metalOrbit tight />
              </div>
              <p className="pointer-events-none absolute inset-x-0 bottom-0 text-center font-mono text-xs tracking-[0.16em] text-white uppercase lg:bottom-6 lg:left-6 lg:text-left">{lead.name} · {rankOf(lead).name}</p>
            </div>
          ) : null}
        </div>
      </section>
      <Reveal>
        <ResonanceChamber />
      </Reveal>
      <Reveal>
        <StatInstruments hype={live.hypeCopied} hunting={live.living} fees={live.fees} />
      </Reveal>
      <Reveal>
        <Comms />
      </Reveal>
      <Reveal>
      <section id="vault" className="space-y-4">
        <div className="flex items-end justify-between gap-3">
          <h2 className="text-3xl font-medium tracking-tight">The vault</h2>
          <p className="font-mono text-[10px] tracking-[0.16em] text-[#8aa39c] uppercase">Nine seeds, nine relics</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {vault.map((echo) => (
            <EchoCard key={echo.holder} echo={echo} />
          ))}
        </div>
      </section>
      </Reveal>
      <Reveal>
      <section className="space-y-4">
        <h2 className="text-3xl font-medium tracking-tight">Returns</h2>
        <DecisionList />
      </section>
      </Reveal>
    </div>
  );
}

function Reveal({ children }: { children: ReactNode }) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(true);
  useEffect(() => {
    const node = ref.current;
    if (!node || reduce) {
      setShown(true);
      return;
    }
    const visible = () => {
      const box = node.getBoundingClientRect();
      return box.top < window.innerHeight * 0.96 && box.bottom > 24;
    };
    if (visible()) {
      setShown(true);
      return;
    }
    setShown(false);
    const show = () => {
      if (visible()) setShown(true);
    };
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) setShown(true);
    }, { threshold: 0.01 });
    observer.observe(node);
    window.addEventListener("scroll", show, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", show);
    };
  }, [reduce]);
  return (
    <div
      ref={ref}
      data-revealed={shown ? "true" : "false"}
      style={{
        opacity: shown ? 1 : 0,
        transform: shown ? "none" : "translateY(16px)",
        transition: reduce ? "none" : "transform 0.4s ease",
      }}
    >
      {children}
    </div>
  );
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
    const layer = document.createElement("canvas");
    const pen = layer.getContext("2d");
    let frame = 0;
    const draw = (now: number) => {
      const width = canvas.clientWidth || 1200;
      const height = canvas.clientHeight || 700;
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      const nextWidth = Math.floor(width * ratio);
      const nextHeight = Math.floor(height * ratio);
      if (canvas.width !== nextWidth || canvas.height !== nextHeight) {
        canvas.width = nextWidth;
        canvas.height = nextHeight;
      }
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
      const narrow = width < 760;
      const base = narrow ? height * 0.97 : height * 0.82;
      const bend = (pointer.current.y - 0.5) * (narrow ? 18 : 50);
      if (pen && (layer.width !== Math.floor(width) || layer.height !== Math.floor(height))) {
        layer.width = Math.max(1, Math.floor(width));
        layer.height = Math.max(1, Math.floor(height));
      }
      if (pen) {
        pen.setTransform(1, 0, 0, 1, 0, 0);
        pen.clearRect(0, 0, layer.width, layer.height);
        pen.globalCompositeOperation = "source-over";
        const paint = (color: string, yShift: number, amp: number) => {
          pen.strokeStyle = color;
          pen.lineWidth = 3;
          pen.shadowColor = color;
          pen.shadowBlur = 10;
          pen.beginPath();
          for (let x = 0; x <= width; x += 6) {
            const y = base + yShift + Math.sin(x * 0.01 + now / 600) * amp + Math.sin(x * 0.004) * bend;
            if (x === 0) pen.moveTo(x, y);
            else pen.lineTo(x, y);
          }
          pen.stroke();
        };
        paint("#3ee0c3", 0, narrow ? 14 : 28);
        paint("#f0b429", 10, narrow ? 9 : 16);
        pen.shadowBlur = 0;
        pen.globalCompositeOperation = "destination-in";
        const mask = pen.createLinearGradient(0, 0, width, 0);
        if (narrow) {
          mask.addColorStop(0, "rgba(0,0,0,0.2)");
          mask.addColorStop(1, "rgba(0,0,0,0.2)");
        } else {
          mask.addColorStop(0, "rgba(0,0,0,0.16)");
          mask.addColorStop(0.38, "rgba(0,0,0,0.22)");
          mask.addColorStop(0.58, "rgba(0,0,0,0.48)");
          mask.addColorStop(0.78, "rgba(0,0,0,0.7)");
          mask.addColorStop(1, "rgba(0,0,0,0.82)");
        }
        pen.fillStyle = mask;
        pen.fillRect(0, 0, width, height);
        ctx.drawImage(layer, 0, 0, width, height);
      }
      for (let i = 0; i < 48; i += 1) {
        const drift = ((now / 40 + i * 37) % height);
        const x = (i * 97 + Math.sin(now / 900 + i) * 24) % width;
        const y = height - drift;
        ctx.fillStyle = i % 3 === 0 ? "rgba(240,180,41,0.75)" : "rgba(215,255,246,0.65)";
        ctx.beginPath();
        ctx.arc(x, y, i % 5 === 0 ? 1.8 : 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.save();
      ctx.translate(width * 0.72, height * 0.42);
      ctx.rotate(-0.4);
      for (let i = 0; i < 5; i += 1) {
        const shaft = ctx.createLinearGradient(-30, -height, 30, height);
        shaft.addColorStop(0, "transparent");
        shaft.addColorStop(0.45, i % 2 ? "rgba(240,180,41,0.08)" : "rgba(62,224,195,0.1)");
        shaft.addColorStop(1, "transparent");
        ctx.fillStyle = shaft;
        ctx.fillRect(-18 + i * 22, -height, 14, height * 2);
      }
      ctx.restore();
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
