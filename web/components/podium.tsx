"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { View } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { AdditiveBlending, CanvasTexture, Color, DoubleSide, Group, type PerspectiveCamera } from "three";
import { Gem } from "@/components/relic-scene";
import type { Winner } from "@/lib/present";

const place = ["", "1st", "2nd", "3rd"];
const ORDER = [2, 1, 3];
const HEIGHT: Record<number, number> = { 1: 1.28, 2: 0.86, 3: 0.58 };
const X: Record<number, number> = { 2: -2.15, 1: 0, 3: 2.15 };

function untilMidnight(now: number): { clock: string; fraction: number } {
  const date = new Date(now);
  const start = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  const next = start + 86_400_000;
  const left = Math.max(0, next - now);
  const hours = Math.floor(left / 3_600_000);
  const minutes = Math.floor((left % 3_600_000) / 60_000);
  const seconds = Math.floor((left % 60_000) / 1000);
  const clock = [hours, minutes, seconds].map((part) => String(part).padStart(2, "0")).join(":");
  return { clock, fraction: Math.min(1, (now - start) / 86_400_000) };
}

function Cam() {
  const camera = useThree((state) => state.camera);
  const size = useThree((state) => state.size);
  useFrame(() => {
    const perspective = camera as PerspectiveCamera;
    perspective.fov = 34;
    const vertical = (34 * Math.PI) / 180;
    const aspect = size.width / Math.max(1, size.height);
    const horizontal = 2 * Math.atan(Math.tan(vertical / 2) * aspect);
    const halfWidth = 3.15;
    const dist = halfWidth / Math.sin((0.86 * horizontal) / 2);
    perspective.position.set(0, 2.55, Math.max(8.4, dist));
    perspective.lookAt(0, 1.15, 0);
    perspective.updateProjectionMatrix();
  }, 50);
  return null;
}

function CardCam() {
  const camera = useThree((state) => state.camera);
  useFrame(() => {
    const perspective = camera as PerspectiveCamera;
    perspective.fov = 50;
    perspective.position.set(0, 0.35, 2.85);
    perspective.lookAt(0, 0, 0);
    perspective.updateProjectionMatrix();
  }, 0);
  return null;
}

const CONE_VERT = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }";
const CONE_FRAG = `
uniform vec3 uColor;
varying vec2 vUv;
void main(){
  float rise = pow(vUv.y, 0.42);
  float edge = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.28, vUv.x);
  float alpha = rise * (0.34 + edge * 0.7);
  vec3 col = mix(uColor, vec3(1.0, 0.97, 0.9), rise * 0.65);
  gl_FragColor = vec4(col, alpha);
}
`;

function coneColor(rank: number) {
  if (rank === 1) return "#f0b429";
  if (rank === 2) return "#ff5ad1";
  return "#7aa2ff";
}

function familyOf(holder: string) {
  const byte = Number.parseInt(holder.replace(/^0x/i, "").slice(0, 2), 16) || 0;
  return byte % 6;
}

function Embers() {
  const reduce = useReducedMotion();
  const group = useRef<Group>(null);
  const count = 60;
  useFrame(({ clock }) => {
    const node = group.current;
    if (!node) return;
    const time = reduce ? 0.4 : clock.elapsedTime;
    node.children.forEach((child, index) => {
      const t = (time * 0.16 + index / count) % 1;
      const base = [-2.15, 0, 2.15][index % 3] ?? 0;
      const ang = index * 2.41 + time * 0.22;
      const spread = 0.12 + t * 0.62;
      child.position.set(base + Math.cos(ang) * spread, 0.05 + t * 3.6, Math.sin(ang) * spread * 0.65);
      child.scale.setScalar(0.25 + Math.sin(t * Math.PI) * 0.85);
    });
  });
  return (
    <group ref={group}>
      {Array.from({ length: count }, (_, index) => (
        <mesh key={index}>
          <sphereGeometry args={[0.035, 6, 6]} />
          <meshBasicMaterial color={index % 3 === 0 ? "#3ee0c3" : "#fff1b0"} transparent opacity={0.9} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

function RankMark({ rank, y }: { rank: number; y: number }) {
  const [map, setMap] = useState<CanvasTexture | null>(null);
  useEffect(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, 256, 256);
    ctx.fillStyle = rank === 1 ? "#f0b429" : "#9dfff0";
    ctx.font = "600 148px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(rank), 128, 138);
    const texture = new CanvasTexture(canvas);
    texture.needsUpdate = true;
    setMap(texture);
    return () => texture.dispose();
  }, [rank]);
  return (
    <group position={[0, y, 0.76]}>
      <mesh>
        <circleGeometry args={[0.16, 28]} />
        <meshStandardMaterial color="#070d11" metalness={0.7} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0, 0.012]}>
        <planeGeometry args={[0.22, 0.22]} />
        <meshBasicMaterial map={map ?? undefined} color={rank === 1 ? "#f0b429" : "#d7fff6"} transparent toneMapped={false} />
      </mesh>
    </group>
  );
}

function ReflectShape({ family }: { family: number }) {
  if (family === 0) return <icosahedronGeometry args={[0.9, 0]} />;
  if (family === 1) return <octahedronGeometry args={[1, 0]} />;
  if (family === 2) return <torusGeometry args={[0.62, 0.22, 12, 24]} />;
  if (family === 3) return <coneGeometry args={[0.7, 1.4, 6]} />;
  if (family === 4) return <dodecahedronGeometry args={[0.85, 0]} />;
  return <torusKnotGeometry args={[0.48, 0.16, 64, 8]} />;
}

function Pedestal({ winner }: { winner: Winner }) {
  const height = HEIGHT[winner.rank] ?? 0.7;
  const x = X[winner.rank] ?? 0;
  return (
    <group position={[x, 0, 0]}>
      <mesh position={[x * 0, height / 2, 0]}>
        <cylinderGeometry args={[0.62, 0.72, height, 28]} />
        <meshStandardMaterial color="#9aa6b2" metalness={0.88} roughness={0.32} />
      </mesh>
      <mesh position={[0, height - 0.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.66, 0.02, 8, 40]} />
        <meshBasicMaterial color={winner.rank === 1 ? "#f0b429" : "#3ee0c3"} toneMapped={false} />
      </mesh>
      <RankMark rank={winner.rank} y={height * 0.48} />
      <mesh position={[0, height + 1.55, 0]} renderOrder={2}>
        <cylinderGeometry args={[0.05, 0.62, 2.35, 28, 1, true]} />
        <shaderMaterial
          transparent
          depthWrite={false}
          blending={AdditiveBlending}
          side={DoubleSide}
          vertexShader={CONE_VERT}
          fragmentShader={CONE_FRAG}
          uniforms={{ uColor: { value: new Color(coneColor(winner.rank)) } }}
        />
      </mesh>
      <spotLight position={[0, height + 3.4, 0.2]} angle={0.32} penumbra={0.85} intensity={12} color="#fff6d2" distance={9} />
      <group position={[0, height + 0.78, 0]} scale={0.64}>
        <Gem echo={{ holder: winner.holder, alive: true, dayPnlHype: winner.dayPnlHype, tradeCount: winner.tradeCount }} framed={false} />
      </group>
    </group>
  );
}

function Stage({ winners }: { winners: Winner[] }) {
  return (
    <>
      <Cam />
      <color attach="background" args={["#07141c"]} />
      <ambientLight intensity={0.45} />
      <group position={[0, -0.001, 0]} scale={[1, -1, 1]}>
        {winners.map((winner) => {
          const height = HEIGHT[winner.rank] ?? 0.7;
          const x = X[winner.rank] ?? 0;
          return (
            <group key={winner.holder}>
              <mesh position={[x, height / 2, 0]}>
                <cylinderGeometry args={[0.62, 0.72, height, 24]} />
                <meshBasicMaterial color="#8fd9cf" transparent opacity={0.34} />
              </mesh>
              <group position={[x, height + 0.78, 0]} scale={0.55}>
                <mesh>
                  <ReflectShape family={familyOf(winner.holder)} />
                  <meshBasicMaterial color={coneColor(winner.rank)} transparent opacity={0.42} />
                </mesh>
              </group>
            </group>
          );
        })}
      </group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <circleGeometry args={[8, 64]} />
        <meshStandardMaterial color="#041018" metalness={1} roughness={0.08} transparent opacity={0.38} envMapIntensity={1.6} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <ringGeometry args={[3.15, 3.22, 80]} />
        <meshBasicMaterial color="#3ee0c3" transparent opacity={0.55} toneMapped={false} />
      </mesh>
      {winners.map((winner) => (
        <Pedestal key={winner.holder} winner={winner} />
      ))}
      <Embers />
    </>
  );
}

export function Podium({ winners }: { winners: Winner[] }) {
  const reduce = useReducedMotion();
  const [clock, setClock] = useState("--:--:--");
  const [fraction, setFraction] = useState(0.4);

  useEffect(() => {
    const tick = () => {
      const next = untilMidnight(Date.now());
      setClock(next.clock);
      setFraction(next.fraction);
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, []);

  if (winners.length === 0) {
    return <p className="panel rounded-2xl px-4 py-8 text-sm text-muted-foreground">No Echo finished the day alive, in profit, and with a trade. There is nothing to pay.</p>;
  }

  const shown = ORDER.map((rank) => winners.find((winner) => winner.rank === rank)).filter((winner): winner is Winner => Boolean(winner));
  const ring = 2 * Math.PI * 18;

  return (
    <div className="panel px-3 py-5 sm:px-5">
      <div id="podium" className="relative h-[560px] overflow-hidden sm:h-[640px]">
        <View className="absolute inset-0" index={60}>
          <Stage winners={shown} />
        </View>
        <div className="pointer-events-none absolute inset-x-0 bottom-16 grid grid-cols-3 text-center">
          {shown.map((winner) => (
            <p key={winner.holder} className="font-mono text-xs tracking-[0.16em] text-[#d7fff6] uppercase">{place[winner.rank]} · {winner.name}</p>
          ))}
        </div>
        <div className="absolute bottom-3 left-3 z-10 flex items-center gap-3 rounded-full border border-[rgba(62,224,195,0.35)] bg-[#07141cf2] px-3 py-2">
          <svg viewBox="0 0 48 48" className="h-11 w-11" aria-hidden>
            <circle cx="24" cy="24" r="18" fill="none" stroke="#1d4a44" strokeWidth="3" />
            <circle
              cx="24"
              cy="24"
              r="18"
              fill="none"
              stroke="#3ee0c3"
              strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray={ring}
              strokeDashoffset={ring * (1 - fraction)}
              transform="rotate(-90 24 24)"
            />
          </svg>
          <span>
            <span className="block font-mono text-[10px] tracking-[0.16em] text-[#8aa39c] uppercase">Next payout</span>
            <span className="font-mono text-sm text-[#f0b429] tabular-nums">{clock}</span>
          </span>
        </div>
      </div>
      <ol className="mt-4 grid gap-3">
        {winners.map((winner) => (
          <motion.li
            key={winner.holder}
            initial={reduce ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: winner.rank * 0.06 }}
          >
            <Link href={`/echo/${winner.holder}`} className="grid grid-cols-[4.5rem_1fr] items-center gap-3 border border-[rgba(62,224,195,0.16)] bg-[#071016] p-2 sm:grid-cols-[6rem_1fr_auto]">
              <span className="aspect-square overflow-hidden">
                <View className="h-full w-full" index={2}>
                  <CardCam />
                  <Gem echo={{ holder: winner.holder, alive: true, dayPnlHype: winner.dayPnlHype, tradeCount: winner.tradeCount }} lite framed={false} />
                </View>
              </span>
              <span>
                <span className="font-mono text-[10px] tracking-[0.16em] text-[#8aa39c] uppercase">{place[winner.rank]}</span>
                <span className="mt-1 block text-xl font-medium">{winner.name}</span>
                <span className="font-mono text-xs text-[#9fb0aa]">{winner.percentLabel} · {winner.tradeCount} {winner.tradeCount === 1 ? "trade" : "trades"}</span>
              </span>
              <span className="hidden font-mono text-lg text-[#3ee0c3] tabular-nums sm:block">{winner.dayPnlHype}</span>
            </Link>
          </motion.li>
        ))}
      </ol>
    </div>
  );
}
