"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "framer-motion";

export function HudBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || reduce) return;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    if (!fine) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dots = Array.from({ length: 42 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 0.6 + Math.random() * 1.4,
      v: 0.00008 + Math.random() * 0.00022,
      a: 0.25 + Math.random() * 0.55,
    }));

    let frame = 0;
    const draw = () => {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const nextWidth = Math.floor(width * ratio);
      const nextHeight = Math.floor(height * ratio);
      if (canvas.width !== nextWidth || canvas.height !== nextHeight) {
        canvas.width = nextWidth;
        canvas.height = nextHeight;
      }
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, width, height);
      for (const dot of dots) {
        dot.y -= dot.v;
        if (dot.y < 0) dot.y = 1;
        ctx.beginPath();
        ctx.strokeStyle = `rgba(62, 224, 195, ${dot.a * 0.25})`;
        ctx.beginPath();
        ctx.arc(width / 2, height * 0.2, ((dot.y * 0.8) + 0.05) * Math.min(width, height), 0, Math.PI * 2);
        ctx.stroke();
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [reduce]);

  return (
    <div className="pointer-events-none fixed inset-0 z-0" aria-hidden>
      <div className="hud-grid absolute inset-0" />
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_0%,#071016_78%)]" />
    </div>
  );
}
