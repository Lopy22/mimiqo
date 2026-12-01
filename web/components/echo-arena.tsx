"use client";

import { useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import { Canvas, useFrame } from "@react-three/fiber";
import { Html, OrbitControls } from "@react-three/drei";
import { useReducedMotion } from "framer-motion";
import type { Group } from "three";
import { useAtmosphere } from "@/components/atmosphere";
import { useLive } from "@/components/live-provider";
import { rankOf } from "@/lib/rank";
import type { EchoProfile } from "@/lib/present";

function Sky() {
  const { night } = useAtmosphere();
  const ref = useRef<Group>(null);
  useFrame(({ scene, clock }) => {
    const shift = (Math.sin(clock.elapsedTime * 0.05) + 1) / 2;
    const day = night ? "#1b1240" : shift > 0.5 ? "#ff8d6b" : "#f3b4d8";
    scene.background = null;
    if (ref.current) ref.current.visible = true;
    void day;
  });
  const color = night ? "#120c28" : "#f0b6c8";
  return (
    <group ref={ref}>
      <mesh scale={40}>
        <sphereGeometry args={[1, 24, 16]} />
        <meshBasicMaterial color={color} side={1} />
      </mesh>
      {night
        ? Array.from({ length: 40 }, (_, index) => (
            <mesh key={index} position={[(index % 8) * 1.6 - 6, 3 + (index % 5) * 0.4, -6 - (index % 4)]}>
              <sphereGeometry args={[0.03, 6, 6]} />
              <meshBasicMaterial color="#fff6d4" />
            </mesh>
          ))
        : null}
      {[ -2.2, 0.4, 2.4 ].map((x, index) => (
        <mesh key={x} position={[x, 2.4 + index * 0.2, -3]}>
          <sphereGeometry args={[0.55, 12, 10]} />
          <meshBasicMaterial color="#fff" transparent opacity={0.35} />
        </mesh>
      ))}
    </group>
  );
}

function EchoActor({ echo, index, total }: { echo: EchoProfile; index: number; total: number }) {
  const ref = useRef<Group>(null);
  const reduce = useReducedMotion();
  const router = useRouter();
  const { pulse } = useLive();
  const rank = rankOf(echo);
  const home = useMemo(() => {
    const angle = (index / Math.max(1, total)) * Math.PI * 2;
    return [Math.cos(angle) * 2.2, 0, Math.sin(angle) * 2.2] as const;
  }, [index, total]);
  const excited = pulse?.holder === echo.holder && (pulse.kind === "copy_buy" || pulse.kind === "copy_sell");
  const line = excited ? pulse?.reason.slice(0, 72) : echo.alive ? "Watching the pool." : "Signal lost.";

  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = reduce ? 0 : clock.elapsedTime;
    ref.current.position.x = home[0] + Math.sin(t * 0.45 + index) * 0.45;
    ref.current.position.z = home[2] + Math.cos(t * 0.33 + index) * 0.35;
    const hop = excited && !reduce ? Math.abs(Math.sin(t * 8)) * 0.45 : Math.abs(Math.sin(t * 2 + index)) * 0.05;
    ref.current.position.y = echo.alive ? hop : 0.02;
    const squash = echo.alive ? 1 + Math.sin(t * 2 + index) * 0.04 : 0.2;
    ref.current.scale.set(1, echo.alive ? squash : 0.25, 1);
  });

  return (
    <group ref={ref} position={home}>
      <mesh
        castShadow={false}
        onClick={(event) => {
          event.stopPropagation();
          router.push(`/echo/${echo.holder}`);
        }}
      >
        <sphereGeometry args={[0.42, 24, 18]} />
        <meshStandardMaterial color={rank.color} emissive={rank.color} emissiveIntensity={excited ? 0.8 : 0.25} roughness={0.45} />
      </mesh>
      <mesh position={[-0.12, 0.1, 0.34]}>
        <sphereGeometry args={[0.07, 10, 8]} />
        <meshBasicMaterial color={echo.alive ? "#fff8e8" : "#ff4d6a"} />
      </mesh>
      <mesh position={[0.12, 0.1, 0.34]}>
        <sphereGeometry args={[0.07, 10, 8]} />
        <meshBasicMaterial color={echo.alive ? "#fff8e8" : "#ff4d6a"} />
      </mesh>
      {excited && !reduce
        ? Array.from({ length: 6 }, (_, dot) => (
            <mesh key={dot} position={[Math.cos(dot) * 0.5, 0.6, Math.sin(dot) * 0.5]}>
              <sphereGeometry args={[0.04, 6, 6]} />
              <meshBasicMaterial color="#ffd56a" />
            </mesh>
          ))
        : null}
      <Html position={[0, 1.15, 0]} center distanceFactor={8} style={{ pointerEvents: "none" }}>
        <div className="w-40 text-center">
          <p className="font-mono text-[10px] tracking-widest text-white/80 uppercase">{echo.name}</p>
          <p className="mt-1 rounded-xl bg-black/55 px-2 py-1 text-[11px] leading-4 text-white backdrop-blur">{line}</p>
        </div>
      </Html>
    </group>
  );
}

function Scene({ echoes }: { echoes: EchoProfile[] }) {
  return (
    <>
      <ambientLight intensity={0.7} />
      <directionalLight position={[4, 8, 2]} intensity={1.2} />
      <Sky />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.45, 0]}>
        <circleGeometry args={[5.2, 48]} />
        <meshStandardMaterial color="#1b2433" />
      </mesh>
      <gridHelper args={[8, 16, "#3de0ff", "#243044"]} position={[0, -0.44, 0]} />
      {echoes.slice(0, 8).map((echo, index) => (
        <EchoActor key={echo.holder} echo={echo} index={index} total={Math.min(8, echoes.length)} />
      ))}
      <OrbitControls enablePan={false} maxPolarAngle={1.15} minDistance={4} maxDistance={12} />
    </>
  );
}

export default function EchoArena() {
  const { book, sample } = useLive();
  const reduce = useReducedMotion();
  return (
    <section className="arena-shell relative left-1/2 h-[78svh] w-screen -translate-x-1/2 overflow-hidden sm:h-[calc(100svh-8.5rem)]">
      {reduce ? (
        <div className="grid h-full place-items-center bg-[#1b1240] text-sm text-white/80">Arena held still. Motion is reduced on this device.</div>
      ) : (
        <Canvas dpr={[1, 1.5]} camera={{ position: [6.2, 5.4, 6.2], fov: 42 }} gl={{ antialias: true, powerPreference: "high-performance" }}>
          <Scene echoes={book.echoes} />
        </Canvas>
      )}
      <div className="pointer-events-none absolute inset-x-0 bottom-4 flex flex-col items-center gap-2 px-4 text-center">
        <p className="rounded-full bg-black/50 px-3 py-1 font-mono text-[11px] tracking-widest text-white/85 uppercase">Drag to look around, tap an Echo</p>
        <p className="max-w-xl rounded-xl border border-[#d6ff4a]/40 bg-[#d6ff4a]/15 px-3 py-2 text-sm text-white">
          {sample
            ? "Sample day, not the testnet. The arena is a simulation until the engine is running."
            : "Live arena. These Echoes are the ones the engine is watching."}
        </p>
      </div>
    </section>
  );
}
