"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Html, OrbitControls } from "@react-three/drei";
import { useReducedMotion } from "framer-motion";
import { CanvasTexture, Group, Mesh, MeshBasicMaterial, Quaternion, Vector3 } from "three";
import { useAtmosphere } from "@/components/atmosphere";
import { ClayBuddy } from "@/components/clay-buddy";
import { useLive } from "@/components/live-provider";
import { rankOf } from "@/lib/rank";
import type { EchoProfile } from "@/lib/present";

const TANKS = {
  KELP: { position: [-2.35, 0, 1.7] as [number, number, number], color: "#3ddc97", liquid: "#1f8f62" },
  DRIFT: { position: [2.35, 0, 1.7] as [number, number, number], color: "#3ec6ff", liquid: "#1478a8" },
  GLASS: { position: [0.05, 0, -1.55] as [number, number, number], color: "#c9a6ff", liquid: "#6d4cb5" },
};

const STATIONS: [number, number, number][] = [
  [-1.55, 0, 0.15],
  [1.55, 0, 0.15],
  [-0.85, 0, 1.25],
  [0.9, 0, 1.25],
  [0, 0, -0.55],
  [-2.15, 0, -0.45],
  [2.15, 0, -0.45],
  [0.15, 0, 0.55],
];

function paintChart(color: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 180;
  canvas.height = 100;
  const ctx = canvas.getContext("2d");
  if (!ctx) return new CanvasTexture(canvas);
  ctx.fillStyle = "#07140f";
  ctx.fillRect(0, 0, 180, 100);
  ctx.strokeStyle = "rgba(255,255,255,0.08)";
  ctx.lineWidth = 1;
  for (let y = 16; y < 100; y += 16) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(180, y);
    ctx.stroke();
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  let y = 72;
  ctx.moveTo(6, y);
  for (let x = 6; x < 174; x += 7) {
    y += Math.sin(x * 0.17) * 7 - 0.6;
    ctx.lineTo(x, Math.max(12, Math.min(88, y)));
  }
  ctx.stroke();
  const map = new CanvasTexture(canvas);
  map.needsUpdate = true;
  return map;
}

function skyTexture(night: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = 16;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (!ctx) return new CanvasTexture(canvas);
  const gradient = ctx.createLinearGradient(0, 0, 0, 256);
  if (night) {
    gradient.addColorStop(0, "#1b1440");
    gradient.addColorStop(0.42, "#6d4d86");
    gradient.addColorStop(1, "#f3b7c8");
  } else {
    gradient.addColorStop(0, "#8ec8ff");
    gradient.addColorStop(0.46, "#f7c3dc");
    gradient.addColorStop(1, "#fff4e4");
  }
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 16, 256);
  const map = new CanvasTexture(canvas);
  map.needsUpdate = true;
  return map;
}

function Monitor({ position, map, rotation = 0 }: { position: [number, number, number]; map: CanvasTexture | null; rotation?: number }) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh position={[0, 0, -0.02]}>
        <boxGeometry args={[0.86, 0.54, 0.06]} />
        <meshStandardMaterial color="#1c2430" />
      </mesh>
      {map ? (
        <mesh position={[0, 0, 0.02]}>
          <planeGeometry args={[0.74, 0.42]} />
          <meshBasicMaterial map={map} />
        </mesh>
      ) : null}
      <mesh position={[0, -0.38, 0]}>
        <boxGeometry args={[0.08, 0.22, 0.08]} />
        <meshStandardMaterial color="#c5d0de" />
      </mesh>
    </group>
  );
}

function Desk({ position, map }: { position: [number, number, number]; map: CanvasTexture | null }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.36, 0]} castShadow>
        <boxGeometry args={[1.35, 0.08, 0.7]} />
        <meshStandardMaterial color="#f6efe2" roughness={0.6} />
      </mesh>
      {[-0.52, 0.52].map((x) => (
        <mesh key={x} position={[x, 0.18, 0]}>
          <boxGeometry args={[0.08, 0.36, 0.52]} />
          <meshStandardMaterial color="#d7e2ee" />
        </mesh>
      ))}
      <mesh position={[0, 0.16, 0.42]}>
        <boxGeometry args={[0.36, 0.32, 0.36]} />
        <meshStandardMaterial color="#f7fbff" />
      </mesh>
      <Monitor position={[0, 0.78, -0.18]} map={map} />
    </group>
  );
}

function Tank({ name }: { name: keyof typeof TANKS }) {
  const tank = TANKS[name];
  return (
    <group position={tank.position}>
      <mesh position={[0, 0.08, 0]}>
        <cylinderGeometry args={[0.42, 0.46, 0.08, 20]} />
        <meshStandardMaterial color="#e7eef6" />
      </mesh>
      <mesh position={[0, 0.48, 0]}>
        <cylinderGeometry args={[0.36, 0.36, 0.78, 24]} />
        <meshStandardMaterial color="#ffffff" transparent opacity={0.18} roughness={0.05} />
      </mesh>
      <mesh position={[0, 0.32, 0]}>
        <cylinderGeometry args={[0.3, 0.3, 0.42, 24]} />
        <meshStandardMaterial color={tank.color} emissive={tank.color} emissiveIntensity={0.7} roughness={0.2} />
      </mesh>
      <mesh position={[0, 0.54, 0]}>
        <cylinderGeometry args={[0.3, 0.3, 0.04, 24]} />
        <meshStandardMaterial color="#ffffff" emissive={tank.color} emissiveIntensity={0.4} />
      </mesh>
      <Html position={[0, 1.05, 0]} center style={{ pointerEvents: "none" }}>
        <span className="rounded-full bg-white/90 px-2 py-0.5 font-mono text-[10px] font-semibold tracking-widest text-slate-700">{name}</span>
      </Html>
    </group>
  );
}

function Plant({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.16, 0]}>
        <cylinderGeometry args={[0.05, 0.08, 0.32, 8]} />
        <meshStandardMaterial color="#8d5a34" />
      </mesh>
      <mesh position={[0, 0.42, 0]}>
        <sphereGeometry args={[0.22, 16, 12]} />
        <meshStandardMaterial color="#6fce62" />
      </mesh>
      <mesh position={[0.12, 0.58, 0.04]}>
        <sphereGeometry args={[0.16, 14, 10]} />
        <meshStandardMaterial color="#8ee07a" />
      </mesh>
    </group>
  );
}

function Room({ map }: { map: CanvasTexture | null }) {
  return (
    <group>
      <mesh position={[0, -0.06, 0.15]} receiveShadow>
        <boxGeometry args={[7.2, 0.12, 5.6]} />
        <meshStandardMaterial color="#d7f3df" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.01, 0.85]}>
        <boxGeometry args={[1.05, 0.03, 2.8]} />
        <meshStandardMaterial color="#f7efe2" />
      </mesh>
      <mesh position={[0, 0.02, 0.2]}>
        <boxGeometry args={[2.4, 0.02, 1.5]} />
        <meshStandardMaterial color="#f8d7c4" />
      </mesh>
      <mesh position={[0, 1.05, -2.55]}>
        <boxGeometry args={[7.2, 2.2, 0.12]} />
        <meshStandardMaterial color="#f7fbff" />
      </mesh>
      <mesh position={[-3.55, 0.22, 0.15]}>
        <boxGeometry args={[0.08, 0.44, 5.5]} />
        <meshStandardMaterial color="#d5e8ff" />
      </mesh>
      <mesh position={[3.55, 0.22, 0.15]}>
        <boxGeometry args={[0.08, 0.44, 5.5]} />
        <meshStandardMaterial color="#d5e8ff" />
      </mesh>
      {Array.from({ length: 14 }, (_, index) => (
        <mesh key={index} position={[-2.1 + index * 0.32, 1.85, -2.46]}>
          <boxGeometry args={[0.22, 0.12, 0.04]} />
          <meshStandardMaterial color={index % 3 === 0 ? "#d6ff4a" : index % 3 === 1 ? "#ff8b7a" : "#7ee7ff"} emissive={index % 2 ? "#d6ff4a" : "#7ee7ff"} emissiveIntensity={0.6} />
        </mesh>
      ))}
      <Desk position={[-1.7, 0, -0.15]} map={map} />
      <Desk position={[1.7, 0, -0.15]} map={map} />
      <mesh position={[-2.55, 0.7, -2.42]}>
        <boxGeometry args={[0.7, 1.1, 0.08]} />
        <meshStandardMaterial color="#f4f7fb" />
      </mesh>
      {["#ff8b7a", "#ffd56a", "#7ee7ff", "#d6ff4a"].map((color, index) => (
        <mesh key={color} position={[-2.7 + (index % 2) * 0.28, 1.05 - Math.floor(index / 2) * 0.22, -2.36]}>
          <boxGeometry args={[0.2, 0.14, 0.04]} />
          <meshStandardMaterial color={color} />
        </mesh>
      ))}
      <Plant position={[-3.05, 0, 2.15]} />
      <Plant position={[3.05, 0, 2.15]} scale={1.15} />
      <Plant position={[3.15, 0, -1.7]} scale={0.8} />
      <Tank name="KELP" />
      <Tank name="DRIFT" />
      <Tank name="GLASS" />
      <group position={[0, 0.02, 0.35]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.46, 0.58, 32]} />
          <meshStandardMaterial color="#d6ff4a" emissive="#d6ff4a" emissiveIntensity={1.1} side={2} />
        </mesh>
        <mesh>
          <cylinderGeometry args={[0.08, 0.22, 0.9, 16]} />
          <meshStandardMaterial color="#b9f4ff" emissive="#3ec6ff" emissiveIntensity={0.8} transparent opacity={0.75} />
        </mesh>
        <pointLight position={[0, 0.6, 0]} color="#d6ff4a" intensity={1.4} distance={3.5} />
      </group>
    </group>
  );
}

function Character({
  echo,
  index,
  spots,
}: {
  echo: EchoProfile;
  index: number;
  spots: React.MutableRefObject<Record<string, [number, number, number]>>;
}) {
  const ref = useRef<Group>(null);
  const reduce = useReducedMotion();
  const router = useRouter();
  const { pulse } = useLive();
  const rank = rankOf(echo);
  const home = STATIONS[index % STATIONS.length] ?? [0, 0, 0];
  const excited = pulse?.holder === echo.holder && (pulse.kind === "copy_buy" || pulse.kind === "copy_sell");
  const thought = excited ? (pulse?.reason ?? "Copying.").slice(0, 72) : echo.alive ? "Watching the pool." : "Signal lost.";

  useFrame(({ clock }) => {
    const node = ref.current;
    if (!node) return;
    const t = reduce ? 0 : clock.elapsedTime;
    const wander = echo.alive && !reduce ? Math.sin(t * 0.45 + index) * 0.18 : 0;
    const hop = echo.alive ? (excited && !reduce ? Math.abs(Math.sin(t * 8)) * 0.22 : Math.abs(Math.sin(t * 2.4 + index)) * 0.045) : 0;
    const x = home[0] + wander;
    const z = home[2] + (echo.alive && !reduce ? Math.cos(t * 0.33 + index) * 0.1 : 0);
    node.position.set(x, hop, z);
    spots.current[echo.holder] = [x, hop + 0.45, z];
  });

  return (
    <group
      ref={ref}
      position={home}
      onClick={(event) => {
        event.stopPropagation();
        router.push(`/echo/${echo.holder}`);
      }}
    >
      <group position={[0, 0.5, 0]}>
        <ClayBuddy color={rank.color} alive={echo.alive} pop={pulse?.holder === echo.holder && pulse.kind === "spawn"} />
      </group>
      <Html position={[index % 2 === 0 ? -0.15 : 0.7, 1.42, 0]} center={false} distanceFactor={9} zIndexRange={[12, 0]} style={{ pointerEvents: "none" }}>
        <div className="w-36 rounded-2xl border border-white/80 bg-white/92 px-2.5 py-1.5 text-left shadow-[0_12px_28px_rgba(40,60,90,0.18)] backdrop-blur-md">
          <div className="flex items-center gap-1.5">
            <span className="size-2 shrink-0 rounded-full" style={{ background: echo.alive ? "#22c55e" : "#ef4444" }} />
            <span className="truncate text-[12px] font-semibold text-slate-800">{echo.name}</span>
          </div>
          <p className="mt-0.5 line-clamp-2 text-[10px] leading-4 text-slate-600">{thought}</p>
        </div>
      </Html>
    </group>
  );
}

function Beams({ spots }: { spots: React.MutableRefObject<Record<string, [number, number, number]>> }) {
  const { pulse } = useLive();
  const mesh = useRef<Mesh>(null);
  const token = pulse?.tokenSymbol?.toUpperCase();
  const tank = token && token in TANKS ? TANKS[token as keyof typeof TANKS] : null;
  useFrame(() => {
    const node = mesh.current;
    const from = pulse ? spots.current[pulse.holder] : undefined;
    if (!node || !tank || !from || (pulse?.kind !== "copy_buy" && pulse?.kind !== "copy_sell")) {
      if (node) node.visible = false;
      return;
    }
    node.visible = true;
    const a = new Vector3(from[0], from[1], from[2]);
    const b = new Vector3(tank.position[0], 0.5, tank.position[2]);
    const dir = b.clone().sub(a);
    const len = Math.max(dir.length(), 0.001);
    node.position.copy(a).add(b).multiplyScalar(0.5);
    node.scale.set(1, len, 1);
    node.quaternion.copy(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), dir.clone().normalize()));
    const material = node.material;
    if (material instanceof MeshBasicMaterial) material.color.set(tank.color);
  });
  return (
    <mesh ref={mesh} visible={false}>
      <cylinderGeometry args={[0.02, 0.02, 1, 8]} />
      <meshBasicMaterial color="#d6ff4a" />
    </mesh>
  );
}

function Backdrop() {
  const { night } = useAtmosphere();
  const { scene } = useThree();
  const texture = useMemo(() => skyTexture(night), [night]);
  useLayoutEffect(() => {
    scene.background = texture;
    return () => {
      scene.background = null;
    };
  }, [scene, texture]);
  return (
    <group>
      {[-4.6, -2.2, 1.4, 4.2].map((x, index) => (
        <group key={x} position={[x, 3.15 + (index % 2) * 0.25, -4.6]}>
          <mesh>
            <sphereGeometry args={[0.55, 16, 12]} />
            <meshStandardMaterial color="#ffffff" />
          </mesh>
          <mesh position={[0.38, 0.05, 0.1]}>
            <sphereGeometry args={[0.38, 14, 10]} />
            <meshStandardMaterial color="#ffffff" />
          </mesh>
          <mesh position={[-0.32, 0.08, 0.05]}>
            <sphereGeometry args={[0.32, 14, 10]} />
            <meshStandardMaterial color="#fffaf4" />
          </mesh>
        </group>
      ))}
      {night
        ? Array.from({ length: 28 }, (_, index) => (
            <mesh key={index} position={[(index % 10) * 0.85 - 3.8, 2.4 + (index % 4) * 0.28, -4.2]}>
              <sphereGeometry args={[0.03, 6, 6]} />
              <meshBasicMaterial color="#fff6d0" />
            </mesh>
          ))
        : null}
    </group>
  );
}

function Freeze({ reduce }: { reduce: boolean | null }) {
  const invalidate = useThree((state) => state.invalidate);
  useLayoutEffect(() => {
    if (reduce) invalidate();
  }, [invalidate, reduce]);
  return null;
}

function Scene({ echoes }: { echoes: EchoProfile[] }) {
  const spots = useRef<Record<string, [number, number, number]>>({});
  const reduce = useReducedMotion();
  const map = useMemo(() => (typeof document === "undefined" ? null : paintChart("#d6ff4a")), []);
  return (
    <>
      <hemisphereLight args={["#fff6ee", "#b7dcc4", 1.25]} />
      <directionalLight position={[4.5, 8, 3]} intensity={1.45} color="#fff4e4" />
      <ambientLight intensity={0.28} />
      <Backdrop />
      <Room map={map} />
      <ContactShadows position={[0, 0.02, 0.15]} opacity={0.38} scale={12} blur={2.2} far={4} color="#5d7f9c" />
      {echoes.slice(0, 8).map((echo, index) => (
        <Character key={echo.holder} echo={echo} index={index} spots={spots} />
      ))}
      <Beams spots={spots} />
      <OrbitControls enablePan={false} maxPolarAngle={1.05} minPolarAngle={0.62} minDistance={6} maxDistance={10} target={[0, 0.55, 0.15]} />
      <Freeze reduce={reduce} />
    </>
  );
}

export default function EchoArena() {
  const { book, sample } = useLive();
  const reduce = useReducedMotion();
  return (
    <section id="floor" className="clay p-3 sm:p-4">
      <div className="screen relative h-[70svh] overflow-hidden rounded-[18px] sm:h-[64svh]">
      <Canvas className="!absolute inset-0"
        dpr={[1, 1.5]}
        frameloop={reduce ? "demand" : "always"}
        camera={{ position: [5.6, 4.5, 6.1], fov: 36 }}
        gl={{ antialias: true, powerPreference: "high-performance" }}
      >
        <Scene echoes={book.echoes} />
      </Canvas>
      <p className="pointer-events-none absolute bottom-3 left-4 rounded-full bg-white/85 px-3 py-1 font-mono text-[10px] tracking-widest text-slate-600 uppercase">
        Drag to look around, tap an Echo
      </p>
      <p className="pointer-events-none absolute right-4 bottom-3 max-w-xs rounded-2xl border border-white/70 bg-white/80 px-3 py-2 text-xs leading-5 text-slate-700">
        {sample ? "Sample day, not the testnet. The floor is a preview until the engine is running." : "Live floor. These are the Echoes the engine is watching."}
      </p>
      </div>
    </section>
  );
}
