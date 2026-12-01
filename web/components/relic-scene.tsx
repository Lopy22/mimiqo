"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { View } from "@react-three/drei";
import { useReducedMotion } from "framer-motion";
import { useEffect } from "react";
import { BufferAttribute, BufferGeometry, DoubleSide, Group, PMREMGenerator, type Texture } from "three";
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
import { rankOf } from "@/lib/rank";
import type { EchoProfile } from "@/lib/present";

export type RelicEcho = Pick<EchoProfile, "holder" | "alive"> & Partial<Pick<EchoProfile, "dayPnlHype" | "tradeCount">>;

const PALETTES = ["#3ee0c3", "#f0b429", "#ff5ad1", "#7aa2ff", "#ff7a45", "#e7ff6a", "#c9a6ff", "#5ce1ff"];

function bytesOf(holder: string): number[] {
  const hex = holder.replace(/^0x/i, "").padEnd(40, "0").slice(0, 40);
  return Array.from({ length: 20 }, (_, index) => Number.parseInt(hex.slice(index * 2, index * 2 + 2), 16) || 0);
}

export function Gem({ echo, hot = false, rays = false, lite = false, framed = true }: { echo: RelicEcho; hot?: boolean; rays?: boolean; lite?: boolean; framed?: boolean }) {
  const group = useRef<Group>(null);
  const camera = useThree((state) => state.camera);
  const reduce = useReducedMotion();
  useLayoutEffect(() => {
    if (!framed) return;
    camera.position.set(0, 0.35, rays ? 4.8 : 2.85);
    camera.lookAt(0, 0, 0);
  }, [camera, framed, rays]);
  const born = useRef(0);
  const bytes = useMemo(() => bytesOf(echo.holder), [echo.holder]);
  const family = bytes[0] % 6;
  const rank = rankOf({ ...echo, dayPnlHype: echo.dayPnlHype ?? "0" } as EchoProfile);
  const color = echo.alive ? rank.color : "#ff6a5a";
  const accent = PALETTES[bytes[2] % PALETTES.length] ?? "#f0b429";
  const trades = echo.tradeCount ?? (bytes[5] % 6) + 1;

  useFrame((_, delta) => {
    const node = group.current;
    if (!node) return;
    born.current = Math.min(1, born.current + delta * (reduce ? 5 : 0.65));
    const reveal = 1 - (1 - born.current) ** 3;
    node.rotation.y += reduce ? 0 : delta * 0.45;
    node.rotation.x = Math.sin(born.current * 6) * (reduce ? 0 : 0.12);
    node.scale.setScalar((echo.alive ? 1 : 0.7) * reveal * (hot ? 1.08 : 1) * (lite ? 0.85 : 1));
  });

  return (
    <group ref={group}>
      <LocalEnv />
      <ambientLight intensity={0.6} />
      <pointLight position={[2, 3, 3]} intensity={24} color="#ffffff" />
      <pointLight position={[-2, -1, 2]} intensity={16} color={accent} />
      {rays
        ? Array.from({ length: 8 }, (_, index) => (
            <mesh key={index} rotation={[0, 0, (index / 8) * Math.PI]} position={[0, 0, -0.2]}>
              <planeGeometry args={[0.03, 2.2]} />
              <meshBasicMaterial color={accent} transparent opacity={0.22} depthWrite={false} />
            </mesh>
          ))
        : null}
      <mesh position={[0, 0, -1.6]}>
        <circleGeometry args={[1.5, 40]} />
        <meshBasicMaterial color={accent} transparent opacity={0.22} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.15, 0]}>
        <circleGeometry args={[0.85, 40]} />
        <meshStandardMaterial color="#071014" metalness={1} roughness={0.18} />
      </mesh>
      <mesh position={[0, -1.05, 0]}>
        <cylinderGeometry args={[0.62, 0.78, 0.16, family + 5]} />
        <meshStandardMaterial color="#14181c" metalness={0.85} roughness={0.28} />
      </mesh>
      {echo.alive ? <Body family={family} color={color} accent={accent} lite={lite} /> : <Shards color={color} accent={accent} />}
      {echo.alive ? (
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.05, 0.018, 8, 48]} />
          <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={2} metalness={1} roughness={0.15} />
        </mesh>
      ) : null}
      <Ribbon freq={4 + trades + (hot ? 3 : 0)} alive={echo.alive} hot={hot} />
    </group>
  );
}

function Body({ family, color, accent, lite }: { family: number; color: string; accent: string; lite: boolean }) {
  return (
    <mesh>
      <Shape family={family} />
      {lite ? (
        <meshStandardMaterial color={color} emissive={accent} emissiveIntensity={0.8} roughness={0.25} metalness={0.4} />
      ) : (
        <meshPhysicalMaterial
          color={color}
          transmission={1}
          thickness={1.5}
          ior={2.4}
          roughness={0.04}
          metalness={0}
          clearcoat={1}
          clearcoatRoughness={0.08}
          iridescence={1}
          iridescenceIOR={1.4}
          attenuationColor={accent}
          attenuationDistance={0.45}
          envMapIntensity={1.6}
        />
      )}
    </mesh>
  );
}

function Shape({ family }: { family: number }) {
  if (family === 0) return <icosahedronGeometry args={[1, 0]} />;
  if (family === 1) return <octahedronGeometry args={[1.05, 0]} />;
  if (family === 2) return <torusGeometry args={[0.7, 0.26, 20, 48]} />;
  if (family === 3) return <coneGeometry args={[0.82, 1.7, 6]} />;
  if (family === 4) return <dodecahedronGeometry args={[0.92, 0]} />;
  return <torusKnotGeometry args={[0.58, 0.18, 90, 12]} />;
}

function Ribbon({ freq, alive, hot }: { freq: number; alive: boolean; hot: boolean }) {
  const geometry = useMemo(() => {
    const count = 48;
    const geo = new BufferGeometry();
    geo.setAttribute("position", new BufferAttribute(new Float32Array(count * 6), 3));
    const index: number[] = [];
    for (let i = 0; i < count - 1; i += 1) {
      const a = i * 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    geo.setIndex(index);
    return geo;
  }, []);
  useFrame(({ clock }) => {
    const array = geometry.attributes.position.array as Float32Array;
    const amp = (alive ? 0.36 : 0.05) * (hot ? 1.3 : 1);
    const count = 48;
    for (let i = 0; i < count; i += 1) {
      const u = i / (count - 1);
      const y = Math.sin(u * freq + clock.elapsedTime * 3.2) * amp;
      const half = hot ? 0.045 : 0.032;
      const x = -0.75 + u * 1.5;
      array[i * 6] = x;
      array[i * 6 + 1] = y + half;
      array[i * 6 + 2] = 0.95;
      array[i * 6 + 3] = x;
      array[i * 6 + 4] = y - 0.07;
      array[i * 6 + 5] = 0.95;
    }
    geometry.attributes.position.needsUpdate = true;
  });
  return (
    <mesh geometry={geometry}>
      <meshBasicMaterial color={alive ? "#fffef6" : "#ffb0a4"} side={DoubleSide} toneMapped={false} />
    </mesh>
  );
}

function Shards({ color, accent }: { color: string; accent: string }) {
  const ref = useRef<Group>(null);
  useFrame(({ clock }) => {
    const node = ref.current;
    if (!node) return;
    node.children.forEach((child, index) => {
      const ang = (index / node.children.length) * Math.PI * 2 + clock.elapsedTime * 0.4;
      const dist = 0.7 + (index % 4) * 0.2;
      child.position.set(Math.cos(ang) * dist, Math.sin(clock.elapsedTime * 1.4 + index) * 0.4, Math.sin(ang) * dist);
      child.rotation.x += 0.02;
      child.rotation.y += 0.03;
    });
  });
  return (
    <group ref={ref}>
      {Array.from({ length: 18 }, (_, index) => (
        <mesh key={index} rotation={[index, index * 0.4, index * 0.2]} scale={0.16 + (index % 3) * 0.05}>
          <coneGeometry args={[0.55, 1.6, 3]} />
          <meshStandardMaterial color={index % 2 ? accent : color} emissive={color} emissiveIntensity={0.9} roughness={0.2} />
        </mesh>
      ))}
    </group>
  );
}

export function GemView({
  echo,
  hot = false,
  rays = false,
  lite = false,
  className = "h-full w-full",
}: {
  echo: RelicEcho;
  hot?: boolean;
  rays?: boolean;
  lite?: boolean;
  className?: string;
}) {
  return (
    <View className={className}>
      <Gem echo={echo} hot={hot} rays={rays} lite={lite} />
    </View>
  );
}
