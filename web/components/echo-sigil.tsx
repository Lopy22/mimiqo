"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "framer-motion";
import { rankOf } from "@/lib/rank";
import type { EchoProfile } from "@/lib/present";

type SigilEcho = Pick<EchoProfile, "holder" | "alive"> & Partial<Pick<EchoProfile, "dayPnlHype" | "tradeCount" | "hypeBalance" | "spawnedAt">>;

function bytesOf(holder: string): number[] {
  const hex = holder.replace(/^0x/i, "").padEnd(40, "0").slice(0, 40);
  return Array.from({ length: 20 }, (_, index) => Number.parseInt(hex.slice(index * 2, index * 2 + 2), 16) || 0);
}

function paint(
  ctx: CanvasRenderingContext2D,
  size: number,
  time: number,
  holder: string,
  alive: boolean,
  color: string,
  pnl: number,
  trades: number,
  hot: boolean,
) {
  const bytes = bytesOf(holder);
  const family = bytes[0] % 4;
  const seed = bytes[3] / 255;
  const cx = size * 0.5;
  const cy = size * 0.52;
  const radius = size * (hot ? 0.34 : 0.3);
  const t = time / 1000;
  ctx.clearRect(0, 0, size, size);
  const bg = ctx.createRadialGradient(cx, cy, radius * 0.2, cx, cy, size * 0.72);
  bg.addColorStop(0, alive ? `${color}55` : "#3a121866");
  bg.addColorStop(0.45, "#07141a");
  bg.addColorStop(1, "#05080c");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  const bloom = ctx.createRadialGradient(cx, cy, radius * 0.1, cx, cy, radius * 1.85);
  bloom.addColorStop(0, alive ? `${color}ee` : "#ff5c4533");
  bloom.addColorStop(0.35, alive ? `${color}55` : "#0000");
  bloom.addColorStop(1, "transparent");
  ctx.fillStyle = bloom;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 1.85, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  if (!alive) ctx.filter = "saturate(0.15) brightness(0.72)";
  if (family === 0) orb(ctx, cx, cy, radius, color, seed, t, hot);
  else if (family === 1) crystal(ctx, cx, cy, radius, color, bytes[1], t);
  else if (family === 2) fork(ctx, cx, cy, radius, color, t, hot);
  else shard(ctx, cx, cy, radius, color, t, hot);
  energy(ctx, cx, cy, radius * 0.72, color, seed, trades, pnl, t, hot, alive);
  ctx.restore();

  if (!alive) cracks(ctx, cx, cy, radius, t);
  else motes(ctx, cx, cy, radius, color, 5 + Math.min(8, Math.round(pnl) + (hot ? 4 : 0)), t, seed);

  ctx.strokeStyle = alive ? "rgba(255,255,255,0.35)" : "rgba(255,90,70,0.45)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 1.08, 0, Math.PI * 2);
  ctx.stroke();
}

function orb(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string, seed: number, t: number, hot: boolean) {
  const body = ctx.createRadialGradient(cx - r * 0.32, cy - r * 0.38, r * 0.05, cx, cy + r * 0.05, r);
  body.addColorStop(0, "#ffffff");
  body.addColorStop(0.12, "#fff6d8");
  body.addColorStop(0.34, color);
  body.addColorStop(0.72, "#062028");
  body.addColorStop(1, "#02060a");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.72)";
  ctx.beginPath();
  ctx.ellipse(cx - r * 0.28, cy - r * 0.34, r * (hot ? 0.2 : 0.16), r * 0.09, -0.7, 0, Math.PI * 2);
  ctx.fill();
  const band = ctx.createLinearGradient(cx - r, cy, cx + r, cy);
  band.addColorStop(0, "transparent");
  band.addColorStop(0.5, `rgba(255,255,255,${0.18 + Math.sin(t * 2 + seed) * 0.08})`);
  band.addColorStop(1, "transparent");
  ctx.fillStyle = band;
  ctx.fillRect(cx - r, cy - r * 0.08, r * 2, r * 0.16);
}

function crystal(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string, turn: number, t: number) {
  const sides = 6;
  const spin = t * 0.4 + turn;
  for (let i = 0; i < sides; i += 1) {
    const a0 = spin + (i / sides) * Math.PI * 2;
    const a1 = spin + ((i + 1) / sides) * Math.PI * 2;
    const light = 0.35 + 0.65 * (0.5 + 0.5 * Math.cos(a0 - Math.PI * 0.8));
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a0) * r, cy + Math.sin(a0) * r * 0.92);
    ctx.lineTo(cx + Math.cos(a1) * r, cy + Math.sin(a1) * r * 0.92);
    ctx.closePath();
    ctx.fillStyle = mix(color, light);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.28)";
    ctx.stroke();
  }
  const core = ctx.createRadialGradient(cx, cy, 2, cx, cy, r * 0.45);
  core.addColorStop(0, "#ffffff");
  core.addColorStop(0.4, color);
  core.addColorStop(1, "transparent");
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.42, 0, Math.PI * 2);
  ctx.fill();
}

function fork(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string, t: number, hot: boolean) {
  const prong = (x: number) => {
    const grad = ctx.createLinearGradient(x, cy - r, x, cy + r * 0.7);
    grad.addColorStop(0, "#ffffff");
    grad.addColorStop(0.3, color);
    grad.addColorStop(1, "#041018");
    ctx.fillStyle = grad;
    ctx.shadowColor = color;
    ctx.shadowBlur = hot ? 28 : 16;
    roundRect(ctx, x - r * 0.12, cy - r, r * 0.24, r * 1.55, r * 0.12);
    ctx.fill();
    ctx.shadowBlur = 0;
  };
  prong(cx - r * 0.38);
  prong(cx + r * 0.38);
  ctx.strokeStyle = "#fff6c8";
  ctx.lineWidth = 3;
  ctx.shadowColor = color;
  ctx.shadowBlur = 18;
  ctx.beginPath();
  const bow = Math.sin(t * 4) * r * 0.08;
  ctx.moveTo(cx - r * 0.38, cy - r * 0.15);
  ctx.quadraticCurveTo(cx, cy - r * 0.55 + bow, cx + r * 0.38, cy - r * 0.15);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = color;
  roundRect(ctx, cx - r * 0.55, cy + r * 0.48, r * 1.1, r * 0.22, 8);
  ctx.fill();
}

function shard(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string, t: number, hot: boolean) {
  const wobble = Math.sin(t * 2) * 0.04;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r * 1.15);
  ctx.lineTo(cx + r * (0.62 + wobble), cy - r * 0.1);
  ctx.lineTo(cx + r * 0.28, cy + r * 0.95);
  ctx.lineTo(cx - r * 0.28, cy + r * 0.95);
  ctx.lineTo(cx - r * (0.62 + wobble), cy - r * 0.1);
  ctx.closePath();
  const grad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  grad.addColorStop(0, "#ffffff");
  grad.addColorStop(0.25, color);
  grad.addColorStop(0.7, "#0a1c24");
  grad.addColorStop(1, "#05080c");
  ctx.fillStyle = grad;
  ctx.shadowColor = color;
  ctx.shadowBlur = hot ? 30 : 18;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "rgba(255,255,255,0.45)";
  ctx.stroke();
}

function energy(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string,
  seed: number,
  trades: number,
  pnl: number,
  t: number,
  hot: boolean,
  alive: boolean,
) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.lineWidth = hot ? 3.4 : 2.4;
  ctx.strokeStyle = alive ? "#f7fff8" : "#ffd0c8";
  ctx.shadowColor = alive ? color : "#ff5c45";
  ctx.shadowBlur = hot ? 22 : 12;
  ctx.beginPath();
  const amp = r * (alive ? 0.42 + Math.min(0.3, pnl / 20) : 0.08) * (hot ? 1.25 : 1);
  for (let i = 0; i <= 64; i += 1) {
    const u = i / 64;
    const x = cx - r + u * r * 2;
    const y =
      cy +
      Math.sin(u * (5 + (trades % 5)) * Math.PI + t * 3 + seed * 6) * amp +
      Math.sin(u * 11 + t * 1.4) * amp * 0.28;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.restore();
}

function motes(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string, count: number, t: number, seed: number) {
  for (let i = 0; i < count; i += 1) {
    const ang = t * (0.7 + (i % 4) * 0.12) + (i / count) * Math.PI * 2 + seed;
    const orbit = r * (1.15 + (i % 3) * 0.12);
    const x = cx + Math.cos(ang) * orbit;
    const y = cy + Math.sin(ang) * orbit * 0.62;
    ctx.fillStyle = i % 2 ? "#fff4c4" : color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(x, y, i % 3 === 0 ? 3.2 : 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.shadowBlur = 0;
}

function cracks(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, t: number) {
  ctx.strokeStyle = "#ffb0a4";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.2, cy - r * 0.6);
  ctx.lineTo(cx + r * 0.05, cy - r * 0.1);
  ctx.lineTo(cx - r * 0.15, cy + r * 0.45);
  ctx.moveTo(cx + r * 0.1, cy - r * 0.3);
  ctx.lineTo(cx + r * 0.4, cy + r * 0.2);
  ctx.stroke();
  if (Math.sin(t * 8) > 0.65) {
    ctx.fillStyle = "rgba(255,80,60,0.18)";
    ctx.fillRect(cx - r, cy - r * 0.2 + Math.sin(t * 20) * 6, r * 2, 8);
  }
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, rad: number) {
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function mix(hex: string, light: number): string {
  const n = hex.replace("#", "");
  const channels = [0, 2, 4].map((index) => {
    const value = Number.parseInt(n.slice(index, index + 2), 16);
    return Math.round(value * light + 255 * (1 - light) * 0.15);
  });
  return `rgb(${channels.join(",")})`;
}

export function EchoSigil({ echo, hot = false, className = "" }: { echo: SigilEcho; hot?: boolean; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const reduce = useReducedMotion();
  const rank = rankOf({ ...echo, dayPnlHype: echo.dayPnlHype ?? "0", alive: echo.alive } as EchoProfile);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let frame = 0;
    const draw = (now: number) => {
      const size = canvas.clientWidth || 320;
      const ratio = Math.min(window.devicePixelRatio || 1, hot ? 2 : 1.5);
      const px = Math.max(2, Math.floor(size * ratio));
      if (canvas.width !== px || canvas.height !== px) {
        canvas.width = px;
        canvas.height = px;
      }
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      paint(ctx, size, reduce ? 1200 : now, echo.holder, echo.alive, rank.color, Math.abs(Number.parseFloat(echo.dayPnlHype ?? "0") || 0), echo.tradeCount ?? 1, hot);
      if (!reduce) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [echo.alive, echo.dayPnlHype, echo.holder, echo.tradeCount, hot, rank.color, reduce]);

  return <canvas ref={ref} className={`block h-full w-full ${className}`} aria-hidden />;
}
