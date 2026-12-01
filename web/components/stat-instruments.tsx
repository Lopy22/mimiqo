"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { View } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { Group, Mesh, PerspectiveCamera, PMREMGenerator, type Texture } from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

let sharedEnv: Texture | null = null;

function LocalEnv() {
  const { gl, scene } = useThree();
  useEffect(() => {
    if (!sharedEnv) {
      const pmrem = new PMREMGenerator(gl);
      sharedEnv = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      pmrem.dispose();
    }
    scene.environment = sharedEnv;
  }, [gl, scene]);
  return null;
}

function useCount(target: number) {
  const reduce = useReducedMotion();
  const [value, setValue] = useState(reduce ? target : 0);
  useEffect(() => {
    if (reduce) {
      setValue(target);
      return;
    }
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 1100);
      setValue(target * (1 - (1 - t) ** 3));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [reduce, target]);
  return value;
}

function Cam({ priority }: { priority: number }) {
  const camera = useThree((state) => state.camera);
  const size = useThree((state) => state.size);
  useFrame(() => {
    const perspective = camera as PerspectiveCamera;
    perspective.fov = 30;
    const vertical = (30 * Math.PI) / 180;
    const aspect = size.width / Math.max(1, size.height);
    const horizontal = 2 * Math.atan(Math.tan(vertical / 2) * aspect);
    const span = Math.min(vertical, horizontal) * 0.62;
    const dist = 0.78 / Math.sin(span / 2);
    perspective.position.set(0, 0.42, dist);
    perspective.lookAt(0, -0.22, 0);
    perspective.updateProjectionMatrix();
  }, priority);
  return null;
}

function LiquidCore({ level }: { level: number }) {
  const body = useRef<Mesh>(null);
  const skin = useRef<Mesh>(null);
  useFrame((_, delta) => {
    const fill = Math.max(0.35, Math.min(0.7, level));
    if (body.current) {
      const next = body.current.scale.y + (fill - body.current.scale.y) * Math.min(1, delta * 2.2);
      body.current.scale.set(0.4, next * 0.46, 0.4);
      body.current.position.y = -0.48 + next * 0.18;
    }
    if (skin.current) {
      const y = -0.48 + Math.max(0.35, Math.min(0.7, level)) * 0.22;
      skin.current.position.y += (y - skin.current.position.y) * Math.min(1, delta * 2.2);
    }
  });
  return (
    <group position={[0, -0.28, 0]} scale={0.72}>
      <Cam priority={11} />
      <LocalEnv />
      <ambientLight intensity={0.7} />
      <pointLight position={[1.2, 1.6, 2]} intensity={22} color="#ffffff" />
      <pointLight position={[-1, -0.4, 1.2]} intensity={12} color="#3ee0c3" />
      <pointLight position={[0, -0.2, 1.4]} intensity={8} color="#fff6c8" />
      <mesh ref={body}>
        <sphereGeometry args={[1, 40, 32]} />
        <meshStandardMaterial color="#0b6e60" emissive="#1ec9ad" emissiveIntensity={0.35} roughness={0.25} metalness={0} />
      </mesh>
      <mesh ref={skin} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.28, 0]}>
        <circleGeometry args={[0.38, 32]} />
        <meshBasicMaterial color="#b8fff2" transparent opacity={0.45} toneMapped={false} />
      </mesh>
      <mesh>
        <sphereGeometry args={[0.92, 64, 64]} />
        <meshPhysicalMaterial
          color="#f4fffc"
          transmission={1}
          thickness={2.2}
          roughness={0.02}
          ior={1.52}
          clearcoat={1}
          clearcoatRoughness={0.03}
          attenuationColor="#d7fff6"
          attenuationDistance={3.2}
          envMapIntensity={1.5}
        />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.78, 0.016, 8, 48]} />
        <meshBasicMaterial color="#d7fff6" transparent opacity={0.8} toneMapped={false} />
      </mesh>
    </group>
  );
}

function OrbitDial({ count }: { count: number }) {
  const spin = useRef<Group>(null);
  const needle = useRef<Mesh>(null);
  const dots = Math.max(6, Math.min(16, Math.round(count) + 5));
  const reduce = useReducedMotion();
  useFrame(({ clock }) => {
    const t = reduce ? 0.8 : clock.elapsedTime;
    if (spin.current) spin.current.rotation.z = t * 0.7;
    if (needle.current) needle.current.rotation.z = Math.sin(t * 0.9) * 0.9 - 0.4;
  });
  return (
    <>
      <Cam priority={13} />
      <ambientLight intensity={0.7} />
      <pointLight position={[0.4, 1.2, 2]} intensity={16} color="#ffffff" />
      <pointLight position={[-0.8, -0.4, 1.5]} intensity={8} color="#f0b429" />
      <group position={[0, -0.22, 0]} scale={0.62} rotation={[0.38, 0.12, 0]}>
      <mesh position={[0, 0, -0.08]}>
        <circleGeometry args={[1.05, 48]} />
        <meshPhysicalMaterial color="#f4fffc" transmission={1} thickness={0.4} roughness={0.08} opacity={0.35} transparent attenuationColor="#102028" attenuationDistance={1.2} />
      </mesh>
      <mesh>
        <torusGeometry args={[0.92, 0.022, 12, 80]} />
        <meshBasicMaterial color="#f0b429" toneMapped={false} />
      </mesh>
      <mesh>
        <torusGeometry args={[0.78, 0.012, 8, 64]} />
        <meshBasicMaterial color="#3ee0c3" transparent opacity={0.7} />
      </mesh>
      {Array.from({ length: 12 }, (_, index) => {
        const angle = (index / 12) * Math.PI * 2;
        return (
          <mesh key={index} position={[Math.cos(angle) * 0.92, Math.sin(angle) * 0.92, 0]}>
            <boxGeometry args={[0.035, index % 3 === 0 ? 0.14 : 0.07, 0.02]} />
            <meshBasicMaterial color="#d7fff6" />
          </mesh>
        );
      })}
      <group ref={spin}>
        {Array.from({ length: dots }, (_, index) => {
          const angle = (index / dots) * Math.PI * 2;
          const radius = index % 2 === 0 ? 0.68 : 0.92;
          return (
            <mesh key={index} position={[Math.cos(angle) * radius, Math.sin(angle) * radius, 0.02]}>
              <sphereGeometry args={[index % 2 === 0 ? 0.055 : 0.04, 10, 10]} />
              <meshBasicMaterial color={index % 2 === 0 ? "#3ee0c3" : "#fff6c8"} toneMapped={false} />
            </mesh>
          );
        })}
      </group>
      <mesh ref={needle} position={[0.28, 0, 0.04]}>
        <boxGeometry args={[0.7, 0.03, 0.03]} />
        <meshBasicMaterial color="#ffffff" toneMapped={false} />
      </mesh>
      <mesh>
        <sphereGeometry args={[0.08, 12, 12]} />
        <meshBasicMaterial color="#f0b429" />
      </mesh>
      </group>
    </>
  );
}

function FeeVessel({ amount }: { amount: number }) {
  const reduce = useReducedMotion();
  const motes = useRef<Group>(null);
  const pile = Math.max(0.2, Math.min(0.7, amount / 14));
  useFrame(({ clock }) => {
    const group = motes.current;
    if (!group) return;
    const time = reduce ? 1.1 : clock.elapsedTime;
    group.children.forEach((child, index) => {
      const phase = (time * 0.42 + index / group.children.length) % 1;
      const settled = index / group.children.length < pile && phase > 0.82;
      const angle = index * 2.399;
      const radius = settled ? 0.08 + (index % 5) * 0.06 : 0.05 + (index % 4) * 0.04;
        child.position.set(
        Math.cos(angle) * radius * 0.7,
        settled ? -0.28 + (index % 5) * 0.045 : 0.36 - phase * 0.62,
        Math.sin(angle) * radius * 0.7,
      );
    });
  });
  return (
    <>
      <Cam priority={15} />
      <LocalEnv />
      <ambientLight intensity={0.65} />
      <pointLight position={[0, 1.2, 2]} intensity={12} color="#ffffff" />
      <group position={[0, -0.32, 0]} scale={0.78}>
      <mesh position={[0, -0.78, 0]}>
        <cylinderGeometry args={[0.46, 0.5, 0.06, 32]} />
        <meshStandardMaterial color="#9aa6b2" metalness={0.92} roughness={0.28} />
      </mesh>
      <mesh position={[0, -0.52, 0]}>
        <cylinderGeometry args={[0.055, 0.08, 0.46, 16]} />
        <meshStandardMaterial color="#c5d0d8" metalness={0.88} roughness={0.22} />
      </mesh>
      <mesh position={[0, -0.08, 0]}>
        <sphereGeometry args={[0.52, 36, 24, 0, Math.PI * 2, Math.PI * 0.42, Math.PI * 0.58]} />
        <meshPhysicalMaterial
          color="#f7fbff"
          transmission={1}
          thickness={1.6}
          roughness={0.04}
          ior={1.45}
          clearcoat={1}
          side={2}
          attenuationColor="#f0b429"
          attenuationDistance={1.2}
        />
      </mesh>
      <mesh position={[0, 0.18, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.5, 0.028, 10, 48]} />
        <meshStandardMaterial color="#d7fff6" metalness={0.7} roughness={0.2} emissive="#f0b429" emissiveIntensity={0.35} />
      </mesh>
      <mesh position={[0, -0.22, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.34, 24]} />
        <meshStandardMaterial color="#6a4a12" metalness={0.4} roughness={0.35} emissive="#f0b429" emissiveIntensity={0.25} />
      </mesh>
      <group ref={motes}>
        {Array.from({ length: 28 }, (_, index) => (
          <mesh key={index}>
            <sphereGeometry args={[0.045, 8, 8]} />
            <meshBasicMaterial color={index % 3 === 0 ? "#fff6c8" : "#f0b429"} toneMapped={false} />
          </mesh>
        ))}
      </group>
      </group>
    </>
  );
}

export function StatInstruments({ hype, hunting, fees }: { hype: number; hunting: number; fees: number }) {
  const hypeShown = useCount(hype);
  const huntShown = useCount(hunting);
  const feeShown = useCount(fees);
  const level = Math.max(0.2, Math.min(0.9, hype / 30));
  return (
    <section id="stats" className="grid gap-3 sm:grid-cols-3" aria-label="Protocol instruments">
      <article className="panel relative h-64 overflow-hidden">
        <View className="absolute inset-0" index={12}>
          <LiquidCore level={level} />
        </View>
        <div className="pointer-events-none relative z-10 p-4">
          <p className="font-mono text-4xl text-[#d7fff6] tabular-nums drop-shadow-[0_2px_8px_#07141c]">{hypeShown.toFixed(2)}</p>
          <p className="mt-1 font-mono text-[10px] tracking-[0.16em] text-[#8aa39c] uppercase">HYPE copied</p>
        </div>
      </article>
      <article className="panel relative h-64 overflow-hidden">
        <View className="absolute inset-0" index={14}>
          <OrbitDial count={hunting} />
        </View>
        <div className="pointer-events-none relative z-10 p-4">
          <p className="font-mono text-4xl text-[#f0b429] tabular-nums drop-shadow-[0_2px_8px_#07141c]">{Math.round(huntShown)}</p>
          <p className="mt-1 font-mono text-[10px] tracking-[0.16em] text-[#8aa39c] uppercase">Echoes hunting</p>
        </div>
      </article>
      <article className="panel relative h-64 overflow-hidden">
        <View className="absolute inset-0" index={16}>
          <FeeVessel amount={fees} />
        </View>
        <div className="pointer-events-none relative z-10 p-4">
          <p className="font-mono text-4xl text-[#d7fff6] tabular-nums drop-shadow-[0_2px_8px_#07141c]">{feeShown.toFixed(2)}</p>
          <p className="mt-1 font-mono text-[10px] tracking-[0.16em] text-[#8aa39c] uppercase">Fees into the vessel</p>
        </div>
      </article>
    </section>
  );
}
