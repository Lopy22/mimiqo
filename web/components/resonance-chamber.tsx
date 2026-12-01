"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "framer-motion";
import { View } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useLayoutEffect } from "react";
import { Group } from "three";
import { Gem } from "@/components/relic-scene";
import { useLive } from "@/components/live-provider";

type Ripple = { born: number; delay: number; x: number; y: number; color: string; echo: boolean };

function angleOf(holder: string): number {
  const n = Number.parseInt(holder.slice(2, 8), 16) || 1;
  return (n % 360) * (Math.PI / 180);
}

function ChamberCam() {
  const camera = useThree((state) => state.camera);
  useLayoutEffect(() => {
    camera.position.set(0, 3.4, 4.6);
    camera.lookAt(0, 0, 0);
  }, [camera]);
  return null;
}

function ChamberRig() {
  const sweep = useRef<Group>(null);
  const { book } = useLive();
  useFrame((_, delta) => {
    if (sweep.current) sweep.current.rotation.y += delta * 0.55;
  });
  const orbit = useRef<Group>(null);
  useFrame((_, delta) => {
    if (orbit.current) orbit.current.rotation.y += delta * 0.15;
  });
  return (
    <>
      <ambientLight intensity={0.8} />
      <pointLight position={[0, 4, 2]} intensity={30} color="#ffffff" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.2, 0]}>
        <ringGeometry args={[1.45, 1.52, 80]} />
        <meshBasicMaterial color="#3ee0c3" transparent opacity={0.7} side={2} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.2, 0]}>
        <ringGeometry args={[2.15, 2.22, 80]} />
        <meshBasicMaterial color="#f0b429" transparent opacity={0.45} side={2} />
      </mesh>
      <group ref={sweep}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.15, 0]}>
          <circleGeometry args={[2.3, 40, 0, 0.7]} />
          <meshBasicMaterial color="#b8fff2" transparent opacity={0.45} depthWrite={false} side={2} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, -0.35]} position={[0, -0.16, 0]}>
          <circleGeometry args={[2.3, 40, 0, 0.9]} />
          <meshBasicMaterial color="#14685c" transparent opacity={0.28} depthWrite={false} side={2} />
        </mesh>
      </group>
      <group ref={orbit}>
        {book.echoes.slice(0, 6).map((echo, index) => {
          const angle = (index / Math.max(1, book.echoes.length)) * Math.PI * 2;
          const dist = echo.alive ? 1.5 : 2.2;
          return (
            <group key={echo.holder}>
              <mesh position={[Math.cos(angle) * dist * 0.5, 0.15, Math.sin(angle) * dist * 0.5]} rotation={[0, -angle + Math.PI / 2, Math.PI / 2]}>
                <cylinderGeometry args={[0.012, 0.012, dist, 6]} />
                <meshBasicMaterial color="#f0b429" transparent opacity={0.85} />
              </mesh>
              <group position={[Math.cos(angle) * dist, 0.45, Math.sin(angle) * dist]} scale={0.42}>
                <Gem echo={echo} lite framed={false} />
              </group>
            </group>
          );
        })}
      </group>
    </>
  );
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

      const sweep = reduce ? -Math.PI / 2 : (time / 2800) * Math.PI * 2;
      for (let trail = 8; trail >= 0; trail -= 1) {
        const ang = sweep - trail * 0.08;
        ctx.strokeStyle = `rgba(62, 224, 195, ${0.55 - trail * 0.06})`;
        ctx.lineWidth = 8 - trail * 0.6;
        ctx.shadowColor = "#3ee0c3";
        ctx.shadowBlur = trail === 0 ? 22 : 0;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(ang) * radius, cy + Math.sin(ang) * radius);
        ctx.stroke();
      }
      ctx.shadowBlur = 0;
      ctx.lineWidth = 1;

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
          const pulseSize = reduce ? 7 : 6 + Math.sin(time / 280 + ang) * 2.2;
          const blob = ctx.createRadialGradient(x, y, 0, x, y, pulseSize * 3);
          blob.addColorStop(0, "#ffffff");
          blob.addColorStop(0.35, "#3ee0c3");
          blob.addColorStop(1, "transparent");
          ctx.fillStyle = blob;
          ctx.beginPath();
          ctx.arc(x, y, pulseSize * 3, 0, Math.PI * 2);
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
        ctx.lineWidth = ripple.echo ? 2 : 4;
        ctx.shadowColor = ripple.color;
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.arc(ripple.x, ripple.y, 8 + progress * radius * (ripple.echo ? 0.55 : 1), 0, Math.PI * 2);
        ctx.stroke();
        ctx.shadowBlur = 0;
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
    <section id="chamber" className="grid gap-3 lg:grid-cols-[200px_1fr_220px]" aria-label="Resonance chamber">
      <aside className="panel flex flex-col gap-3 p-4">
        <p className="font-mono text-[10px] tracking-[0.16em] text-[#8aa39c] uppercase">On the scope</p>
        <p className="font-mono text-5xl text-[#3ee0c3]">{book.echoes.filter((echo) => echo.alive).length}</p>
        <ul className="space-y-2">
          {book.echoes.slice(0, 6).map((echo) => (
            <li key={echo.holder} className="flex items-center justify-between gap-2 font-mono text-[11px]">
              <span className={echo.alive ? "text-[#d7fff6]" : "text-[#ff8d7a]"}>{echo.name}</span>
              <span className="text-[#f0b429]">{echo.alive ? echo.dayPnlHype : "flat"}</span>
            </li>
          ))}
        </ul>
      </aside>
      <div className="panel overflow-hidden">
        <View className="block h-[52svh] w-full sm:h-[520px]">
          <ChamberCam />
          <color attach="background" args={["#07141c"]} />
          <fog attach="fog" args={["#07141c", 5, 14]} />
          <gridHelper args={[14, 28, "#1d6b5e", "#123832"]} position={[0, -1.4, 0]} />
          <ChamberRig />
        </View>
        <p className="border-t border-[rgba(62,224,195,0.15)] px-4 py-2 font-mono text-[11px] tracking-wide text-[#9fb8b2]">
          {sample ? "Preview, not the chain. " : ""}A holder trade leaves the center. The copy comes back later and thinner.
        </p>
      </div>
      <aside className="panel space-y-3 p-4">
        <p className="font-mono text-[10px] tracking-[0.16em] text-[#8aa39c] uppercase">Last return</p>
        <p className="text-sm leading-6 text-[#e7f6f2]">{pulse?.reason ?? "Waiting for the next trade."}</p>
        <p className="font-mono text-xs text-[#f0b429]">{pulse ? `${pulse.name} · ${pulse.tokenSymbol}` : "—"}</p>
      </aside>
    </section>
  );
}
