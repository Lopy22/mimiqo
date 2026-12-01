"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "framer-motion";
import { traitsFromAddress } from "@/lib/avatar";
import { rankOf } from "@/lib/rank";
import type { EchoProfile } from "@/lib/present";

const TIER: Record<string, [string, string, string]> = {
  Bronze: ["#8a5a32", "#e0a070", "#ffd0a4"],
  Silver: ["#8ea0b8", "#e8eef6", "#ffffff"],
  Gold: ["#a87820", "#ffd56a", "#fff1b8"],
  Platinum: ["#8fd48a", "#d6ff4a", "#f4ffe0"],
  Diamond: ["#3aa0c8", "#9be7ff", "#e8fbff"],
  Legend: ["#d6ff4a", "#3de0ff", "#ffe38a"],
  Fallen: ["#6a2030", "#ff4d6a", "#ffd0d6"],
};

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
    const seed = traits ? traits.bearing + traits.rings * 17 : 1;
    const tier = TIER[rank.name] ?? TIER.Bronze;
    const palette: [string, string, string] = traits ? [traits.hex, tier[1], tier[2]] : tier;
    let frame = 0;
    let blink = 0;

    const draw = (time: number) => {
      const size = canvas.clientWidth || 280;
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      const px = Math.floor(size * ratio);
      if (canvas.width !== px) {
        canvas.width = px;
        canvas.height = px;
      }
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, size, size);
      const shift = reduce ? 0 : (Math.sin(time / 1400) + 1) / 2;
      const breath = reduce ? 1 : 1 + Math.sin(time / 900) * 0.03;
      const cols = 42;
      const gap = size / cols;
      const cx = size / 2;
      const cy = size * 0.46;
      const rx = size * 0.3 * breath;
      const ry = size * 0.36 * breath;
      blink = reduce ? 1 : Math.sin(time / 3200 + seed) > 0.92 ? 0.15 : 1;
      for (let y = 0; y < cols; y += 1) {
        for (let x = 0; x < cols; x += 1) {
          const pxX = (x + 0.5) * gap;
          const pxY = (y + 0.5) * gap;
          const nx = (pxX - cx) / rx;
          const ny = (pxY - cy) / ry;
          const blob = nx * nx + ny * ny;
          if (blob > 1.05) continue;
          const fade = Math.max(0, 1 - blob);
          const n = Math.abs(Math.sin(x * 12.9898 + y * 78.233 + seed));
          if (n > 0.82 && blob > 0.2) continue;
          const spark = !reduce && n > 0.78 && Math.sin(time / 180 + x + y) > 0.65;
          const color = spark ? palette[2] : shift > 0.66 ? palette[1] : shift > 0.33 ? palette[0] : palette[1];
          ctx.globalAlpha = 0.25 + fade * 0.75;
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(pxX, pxY, spark ? gap * 0.28 : gap * 0.16, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      const eyeY = cy - ry * 0.08;
      const eyeX = rx * 0.38;
      for (const side of [-1, 1]) {
        ctx.fillStyle = "#071018";
        ctx.beginPath();
        ctx.ellipse(cx + side * eyeX, eyeY, gap * 1.1, gap * 1.3 * blink, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = palette[2];
        ctx.shadowColor = palette[2];
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(cx + side * eyeX, eyeY, gap * 0.45 * blink, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      }
      if (!reduce) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [echo.holder, rank.name, reduce]);

  return <canvas ref={canvasRef} className={`h-full w-full bg-[#05070b] ${className}`} aria-hidden />;
}
