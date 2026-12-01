"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "framer-motion";
import { useLive } from "@/components/live-provider";

type Ripple = { born: number; delay: number; x: number; y: number; color: string; echo: boolean };

function angleOf(holder: string): number {
  const n = Number.parseInt(holder.slice(2, 8), 16) || 1;
  return (n % 360) * (Math.PI / 180);
}

export function ResonanceChamber() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduce = useReducedMotion();
  const { book, pulse, sample } = useLive();
  const pulseRef = useRef(pulse);
  const ripples = useRef<Ripple[]>([]);
  pulseRef.current = pulse;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let frame = 0;
    let seen = "";

    const draw = (time: number) => {
      const width = canvas.clientWidth || 800;
      const height = canvas.clientHeight || 520;
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      const nextW = Math.floor(width * ratio);
      const nextH = Math.floor(height * ratio);
      if (canvas.width !== nextW || canvas.height !== nextH) {
        canvas.width = nextW;
        canvas.height = nextH;
      }
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.fillStyle = "#071016";
      ctx.fillRect(0, 0, width, height);
      const cx = width / 2;
      const cy = height / 2 + 8;
      const radius = Math.min(width, height) * 0.38;
      const current = pulseRef.current;
      if (current && current.id !== seen && (current.kind === "copy_buy" || current.kind === "copy_sell" || current.kind === "spawn")) {
        seen = current.id;
        const echo = book.echoes.find((item) => item.holder === current.holder);
        const ang = angleOf(current.holder);
        const dist = radius * (echo?.alive === false ? 0.92 : 0.55);
        ripples.current.push({ born: time, delay: 0, x: cx, y: cy, color: "#3ee0c3", echo: false });
        ripples.current.push({
          born: time,
          delay: reduce ? 0 : 700,
          x: cx + Math.cos(ang) * dist,
          y: cy + Math.sin(ang) * dist,
          color: "#f0b429",
          echo: true,
        });
        ripples.current = ripples.current.slice(-12);
      }

      ctx.strokeStyle = "rgba(62, 224, 195, 0.18)";
      ctx.lineWidth = 1;
      for (let ring = 1; ring <= 4; ring += 1) {
        ctx.beginPath();
        ctx.arc(cx, cy, (radius * ring) / 4, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.strokeStyle = "rgba(62, 224, 195, 0.08)";
      ctx.beginPath();
      ctx.moveTo(cx - radius, cy);
      ctx.lineTo(cx + radius, cy);
      ctx.moveTo(cx, cy - radius);
      ctx.lineTo(cx, cy + radius);
      ctx.stroke();

      const sweep = reduce ? -Math.PI / 2 : (time / 4000) * Math.PI * 2;
      ctx.strokeStyle = "rgba(62, 224, 195, 0.55)";
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(sweep) * radius, cy + Math.sin(sweep) * radius);
      ctx.stroke();

      for (const echo of book.echoes.slice(0, 12)) {
        const ang = angleOf(echo.holder);
        const dist = echo.alive ? radius * (0.28 + (Math.abs(Number.parseFloat(echo.dayPnlHype) || 0) % 6) / 10) : radius * 0.9;
        const x = cx + Math.cos(ang) * dist;
        const y = cy + Math.sin(ang) * dist;
        if (!echo.alive) {
          ctx.strokeStyle = "#ff5c45";
          ctx.globalAlpha = 0.7;
          ctx.beginPath();
          ctx.moveTo(x - 10, y);
          ctx.lineTo(x + 10, y);
          ctx.stroke();
          ctx.globalAlpha = 1;
        } else {
          const pulseSize = reduce ? 4 : 3.5 + Math.sin(time / 280 + ang) * 1.4;
          ctx.fillStyle = "#3ee0c3";
          ctx.beginPath();
          ctx.arc(x, y, pulseSize, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "rgba(62, 224, 195, 0.4)";
          ctx.beginPath();
          ctx.arc(x, y, pulseSize + 6, 0, Math.PI * 2);
          ctx.stroke();
        }
        const delta = Math.atan2(Math.sin(ang - sweep), Math.cos(ang - sweep));
        if (Math.abs(delta) < 0.35) {
          ctx.fillStyle = "#d7fff6";
          ctx.font = "12px ui-monospace, monospace";
          ctx.fillText(echo.name, x + 10, y - 8);
        }
      }

      const now = time;
      ripples.current = ripples.current.filter((ripple) => now - ripple.born < 2600 + ripple.delay);
      for (const ripple of ripples.current) {
        const age = now - ripple.born - ripple.delay;
        if (age < 0) continue;
        const span = ripple.echo ? 1600 : 1200;
        const progress = Math.min(1, age / span);
        ctx.strokeStyle = ripple.color;
        ctx.globalAlpha = (1 - progress) * (ripple.echo ? 0.55 : 0.9);
        ctx.lineWidth = ripple.echo ? 1 : 2;
        ctx.beginPath();
        ctx.arc(ripple.x, ripple.y, 8 + progress * radius * (ripple.echo ? 0.45 : 0.85), 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      ctx.fillStyle = "rgba(215, 255, 246, 0.7)";
      ctx.font = "11px ui-monospace, monospace";
      ctx.fillText(sample ? "PREVIEW  ·  NOT THE CHAIN" : "LIVE RETURN", 16, 22);
      ctx.fillStyle = "#3ee0c3";
      ctx.fillText("OUT", width - 92, 22);
      ctx.fillStyle = "#f0b429";
      ctx.fillText("BACK", width - 52, 22);

      if (!reduce) frame = requestAnimationFrame(draw);
    };

    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [book.echoes, reduce, sample]);

  return (
    <section id="chamber" className="panel overflow-hidden" aria-label="Resonance chamber">
      <canvas ref={canvasRef} className="block h-[68svh] w-full sm:h-[560px]" />
      <p className="border-t border-[rgba(62,224,195,0.15)] px-4 py-2 font-mono text-[11px] tracking-wide text-[#9fb8b2]">
        A holder trade leaves the center. The copy comes back from that Echo, later and thinner. A flat line is a dead signal.
      </p>
    </section>
  );
}
