"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "framer-motion";
import { traitsFromAddress } from "@/lib/avatar";
import { rankOf } from "@/lib/rank";
import type { EchoProfile } from "@/lib/present";

function mix(a: string, b: string, t: number) {
  const parse = (hex: string) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
  const left = parse(a);
  const right = parse(b);
  const out = left.map((channel, index) => Math.round(channel + ((right[index] ?? channel) - channel) * t));
  return `rgb(${out[0]}, ${out[1]}, ${out[2]})`;
}

export function EchoPortrait({ echo, className = "" }: { echo: Pick<EchoProfile, "holder" | "alive" | "dayPnlHype">; className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduce = useReducedMotion();
  const rank = rankOf(echo as EchoProfile);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const traits = traitsFromAddress(echo.holder);
    const seed = traits ? (traits.bearing % 360) / 360 : 0.2;
    const hair = Number.parseInt(echo.holder.slice(2, 6), 16) || traits?.rings || 3;
    const faceShift = (Number.parseInt(echo.holder.slice(6, 10), 16) % 100) / 100;
    let frame = 0;

    const draw = (time: number) => {
      const size = canvas.clientWidth || 360;
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      const px = Math.floor(size * ratio);
      const height = Math.floor(size * 1.05);
      if (canvas.width !== px) {
        canvas.width = px;
        canvas.height = Math.floor(height * ratio);
      }
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.fillStyle = "#07090e";
      ctx.fillRect(0, 0, size, height);
      const cols = 132;
      const gap = size / cols;
      const cx = size * 0.5;
      const cy = size * 0.5;
      const breath = reduce ? 1 : 1 + Math.sin(time / 1300 + seed * 6) * 0.012;
      const blink = !echo.alive ? 0.12 : reduce ? 1 : Math.sin(time / 3200 + seed * 8) > 0.96 ? 0.12 : 1;
      const rx = size * 0.27 * breath;
      const ry = size * 0.32 * breath;
      const eyeGap = 0.22 + faceShift * 0.16;
      const chinPinch = 0.12 + (hair % 5) * 0.05;
      const ink = echo.alive ? rank.color : "#ff8b9a";
      const hairInk = echo.alive ? mix(rank.color, "#071018", 0.45) : "#6a3040";

      for (let y = 0; y < cols; y += 1) {
        for (let x = 0; x < cols; x += 1) {
          const pxX = (x + 0.5) * gap;
          const py = (y + 0.5) * gap;
          const nx = (pxX - cx) / rx;
          const ny = (py - cy) / ry;
          const chin = ny > 0.1 ? 1 - (ny - 0.1) * chinPinch * 4 : 1;
          const head = (nx * nx) / (chin * chin) + ny * ny;
          const hairBulge = ny < 0.05 + (hair % 3) * 0.04 ? (nx * nx) / 1.15 + ((ny + 0.35) * (ny + 0.35)) / 0.85 : 2;
          const sideHair = Math.abs(nx) > 0.72 && ny < 0.55 && ny > -0.2 ? (Math.abs(nx) - 0.72) / 0.38 + (ny * ny) / 2 : 2;
          const inside = head < 1 || hairBulge < 1 || sideHair < 1;
          if (!inside) continue;
          const inHair = head > 0.92 || hairBulge < 1 || (ny < -0.08 && Math.abs(nx) < 0.95) || sideHair < 1;
          const edge = Math.min(head, hairBulge, sideHair);
          const rim = edge > 0.78 && edge < 1.05 ? (1 - Math.abs(edge - 0.9) / 0.2) : 0;
          const cheek = Math.exp(-((nx - 0.42) ** 2 + (ny - 0.18) ** 2) * 14) + Math.exp(-((nx + 0.42) ** 2 + (ny - 0.18) ** 2) * 14);
          const nose = Math.exp(-(nx * nx) / 0.01 - ((ny - 0.18) ** 2) / 0.04);
          const mouth = Math.exp(-((nx * nx) / 0.05) - ((ny - 0.42) ** 2) / 0.008);
          let light = inHair ? 0.28 : 0.42 + (1 - Math.min(head, 1)) * 0.45 + cheek * 0.25 - nose * 0.35 - mouth * 0.4;
          light = Math.min(1, light + rim * 0.85);
          const spark = !reduce && echo.alive && (x * 17 + y * 9 + Math.floor(time / 180)) % 211 === 0;
          const radius = gap * (inHair ? 0.22 + light * 0.28 : 0.18 + light * 0.48);
          ctx.fillStyle = spark ? "#ffffff" : inHair ? hairInk : ink;
          ctx.globalAlpha = spark ? 1 : 0.42 + light * 0.58;
          ctx.beginPath();
          ctx.arc(pxX, py, Math.max(0.4, radius), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.globalAlpha = 1;
      const eyeY = cy - ry * (0.08 - faceShift * 0.1);
      for (const side of [-1, 1]) {
        const ex = cx + side * rx * eyeGap;
        ctx.save();
        ctx.shadowColor = echo.alive ? "#ffffff" : "#ff8b9a";
        ctx.shadowBlur = echo.alive ? 18 : 6;
        ctx.fillStyle = echo.alive ? "#ffffff" : "#ffd0d6";
        ctx.beginPath();
        if (blink < 0.4) {
          ctx.ellipse(ex, eyeY, gap * 2.4, gap * 0.45, 0, 0, Math.PI * 2);
        } else {
          ctx.ellipse(ex, eyeY, gap * 2.3, gap * 1.15, side * -0.4, 0, Math.PI * 2);
        }
        ctx.fill();
        ctx.restore();
      }
      if (!reduce) frame = requestAnimationFrame(draw);
    };

    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [echo.alive, echo.dayPnlHype, echo.holder, rank.color, reduce]);

  return <canvas ref={canvasRef} className={`block h-full w-full ${className}`} aria-hidden />;
}
