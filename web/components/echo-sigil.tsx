"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "framer-motion";
import type { EchoProfile } from "@/lib/present";

type SigilEcho = Pick<EchoProfile, "holder" | "alive"> & Partial<Pick<EchoProfile, "dayPnlHype" | "tradeCount" | "hypeBalance">>;

function seedBytes(holder: string): number[] {
  const hex = holder.replace(/^0x/i, "").padEnd(40, "0").slice(0, 40);
  return Array.from({ length: 20 }, (_, index) => Number.parseInt(hex.slice(index * 2, index * 2 + 2), 16) || 0);
}

export function EchoSigil({ echo, className = "" }: { echo: SigilEcho; className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const bytes = seedBytes(echo.holder);
    const mode = bytes[0] % 4;
    const a = 2 + (bytes[1] % 5);
    const b = 3 + (bytes[2] % 6);
    const phase = (bytes[3] / 255) * Math.PI * 2;
    const pnl = Number.parseFloat(echo.dayPnlHype ?? "0") || 0;
    const gain = 0.35 + Math.min(0.6, Math.abs(pnl) / 12);
    const trades = echo.tradeCount ?? bytes[4] % 6;
    let frame = 0;

    const draw = (time: number) => {
      const size = canvas.clientWidth || 280;
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      const px = Math.floor(size * ratio);
      if (canvas.width !== px || canvas.height !== px) {
        canvas.width = px;
        canvas.height = px;
      }
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, size, size);
      ctx.fillStyle = "#071016";
      ctx.fillRect(0, 0, size, size);
      const cx = size / 2;
      const cy = size / 2;
      const radius = size * 0.38;
      const t = reduce ? phase : time / 900 + phase;
      ctx.strokeStyle = echo.alive ? "rgba(62, 224, 195, 0.35)" : "rgba(255, 92, 69, 0.25)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.stroke();

      if (!echo.alive) {
        ctx.strokeStyle = "#ff5c45";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        const y = cy;
        ctx.moveTo(cx - radius, y);
        for (let x = 0; x <= radius * 2; x += 3) {
          const noise = reduce ? 0 : Math.sin(x * 0.7 + t * 8) * (x % 17 === 0 ? 6 : 1.2);
          ctx.lineTo(cx - radius + x, y + noise);
        }
        ctx.stroke();
      } else if (mode === 0) {
        ctx.strokeStyle = "#3ee0c3";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let i = 0; i <= 240; i += 1) {
          const u = (i / 240) * Math.PI * 2;
          const x = cx + Math.sin(a * u + t) * radius * gain;
          const y = cy + Math.sin(b * u + phase) * radius * gain * 0.85;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      } else if (mode === 1) {
        const bars = 28 + (bytes[5] % 12);
        for (let i = 0; i < bars; i += 1) {
          const ang = (i / bars) * Math.PI * 2 + t * 0.15;
          const amp = 0.25 + 0.7 * Math.abs(Math.sin(i * 0.7 + bytes[6] + t + trades));
          ctx.strokeStyle = i % 4 === 0 ? "#f0b429" : "#3ee0c3";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(ang) * radius * 0.28, cy + Math.sin(ang) * radius * 0.28);
          ctx.lineTo(cx + Math.cos(ang) * radius * amp, cy + Math.sin(ang) * radius * amp);
          ctx.stroke();
        }
      } else if (mode === 2) {
        const origins = [
          { x: cx - radius * 0.28, y: cy, color: "#3ee0c3" },
          { x: cx + radius * 0.22, y: cy - radius * 0.08, color: "#f0b429" },
        ];
        for (const origin of origins) {
          for (let ring = 1; ring <= 4 + (trades % 3); ring += 1) {
            const wobble = reduce ? 0 : Math.sin(t * 2 + ring) * 4;
            ctx.strokeStyle = origin.color;
            ctx.globalAlpha = 0.85 - ring * 0.14;
            ctx.beginPath();
            ctx.arc(origin.x, origin.y, ring * (radius / 6) + wobble, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
        ctx.globalAlpha = 1;
      } else {
        ctx.strokeStyle = "#3ee0c3";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let x = 0; x <= size; x += 2) {
          const u = x / size;
          const y =
            cy +
            Math.sin(u * a * Math.PI * 2 + t) * radius * 0.45 * gain +
            Math.sin(u * b * Math.PI * 2 + phase) * radius * 0.22;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      ctx.fillStyle = echo.alive ? "#9af6e4" : "#ffb0a4";
      ctx.font = "11px ui-monospace, monospace";
      ctx.fillText(echo.alive ? `H${a}:${b}` : "FLAT", 12, size - 14);
      if (!reduce) frame = requestAnimationFrame(draw);
    };

    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [echo.alive, echo.dayPnlHype, echo.holder, echo.tradeCount, reduce]);

  return <canvas ref={canvasRef} className={`block aspect-square h-full w-full ${className}`} aria-hidden />;
}
