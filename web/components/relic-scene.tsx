"use client";

import { useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { useReducedMotion } from "framer-motion";
import { BufferAttribute, BufferGeometry, Color, DoubleSide, Group, ShaderMaterial } from "three";
import { rankOf } from "@/lib/rank";
import type { EchoProfile } from "@/lib/present";

export type RelicEcho = Pick<EchoProfile, "holder" | "alive"> & Partial<Pick<EchoProfile, "dayPnlHype" | "tradeCount">>;

const VERT = `
varying vec3 vNormal;
varying vec3 vWorld;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const FRAG = `
precision mediump float;
uniform vec3 uColor;
uniform vec3 uColor2;
uniform float uTime;
uniform float uFreq;
uniform float uHot;
varying vec3 vNormal;
varying vec3 vWorld;
void main() {
  vec3 viewDir = normalize(cameraPosition - vWorld);
  float fres = pow(1.0 - abs(dot(normalize(vNormal), viewDir)), 2.1);
  float band = 0.5 + 0.5 * sin(vWorld.y * uFreq + uTime * 2.4);
  vec3 col = uColor * (0.18 + band * 0.55) + uColor2 * fres * (1.15 + uHot * 0.6);
  col += vec3(1.0) * pow(fres, 3.5);
  gl_FragColor = vec4(col, 0.42 + fres * 0.58);
}
`;

const PALETTES = ["#3ee0c3", "#f0b429", "#ff5ad1", "#7aa2ff", "#ff7a45", "#d6ff4a", "#c9a6ff", "#5ce1ff"];

function bytesOf(holder: string): number[] {
  const hex = holder.replace(/^0x/i, "").padEnd(40, "0").slice(0, 40);
  return Array.from({ length: 20 }, (_, index) => Number.parseInt(hex.slice(index * 2, index * 2 + 2), 16) || 0);
}

function Crystal({ echo, hot, rays }: { echo: RelicEcho; hot: boolean; rays: boolean }) {
  const group = useRef<Group>(null);
  const material = useRef<ShaderMaterial>(null);
  const reduce = useReducedMotion();
  const born = useRef(0);
  const bytes = useMemo(() => bytesOf(echo.holder), [echo.holder]);
  const family = bytes[0] % 8;
  const rank = rankOf({ ...echo, dayPnlHype: echo.dayPnlHype ?? "0" } as EchoProfile);
  const color = echo.alive ? rank.color : "#ff6a5a";
  const accent = PALETTES[bytes[2] % PALETTES.length] ?? "#f0b429";
  const trades = echo.tradeCount ?? (bytes[5] % 6) + 1;
  const freq = 5 + trades + (hot ? 4 : 0);

  useFrame(({ clock }, delta) => {
    const node = group.current;
    if (!node) return;
    born.current = Math.min(1, born.current + delta * (reduce ? 4 : 0.7));
    const reveal = 1 - (1 - born.current) ** 3;
    const spin = reduce ? 0.4 : clock.elapsedTime * 0.45;
    node.rotation.y = spin;
    node.rotation.x = Math.sin(clock.elapsedTime * 0.6) * (reduce ? 0 : 0.18);
    node.scale.setScalar((echo.alive ? 1 : 0.72) * reveal * (hot ? 1.06 : 1));
    if (material.current) {
      material.current.uniforms.uTime.value = clock.elapsedTime;
      material.current.uniforms.uHot.value = hot ? 1 : 0;
      material.current.uniforms.uFreq.value = freq;
    }
  });

  return (
    <group ref={group}>
      {rays
        ? Array.from({ length: 10 }, (_, index) => (
            <mesh key={index} rotation={[0, 0, (index / 10) * Math.PI]}>
              <planeGeometry args={[0.035, 3.4]} />
              <meshBasicMaterial color={accent} transparent opacity={0.16} depthWrite={false} />
            </mesh>
          ))
        : null}
      {echo.alive ? (
        <mesh>
          <Shape family={family} />
          <shaderMaterial
            ref={material}
            transparent
            depthWrite
            vertexShader={VERT}
            fragmentShader={FRAG}
            uniforms={{
              uColor: { value: new Color(color) },
              uColor2: { value: new Color(accent) },
              uTime: { value: 0 },
              uFreq: { value: freq },
              uHot: { value: hot ? 1 : 0 },
            }}
          />
        </mesh>
      ) : (
        <Shards color={color} accent={accent} />
      )}
      <Wave freq={freq} hot={hot} alive={echo.alive} />
      <Motes count={echo.alive ? 8 + Math.min(8, trades) : 16} color={accent} radius={echo.alive ? 1.25 : 1.7} />
      <pointLight position={[1.5, 2, 2]} intensity={18} color="#ffffff" />
      <pointLight position={[-2, -1, 1]} intensity={12} color={accent} />
    </group>
  );
}

function Shape({ family }: { family: number }) {
  if (family === 0) return <icosahedronGeometry args={[1, 0]} />;
  if (family === 1) return <octahedronGeometry args={[1.05, 0]} />;
  if (family === 2) return <torusGeometry args={[0.72, 0.28, 16, 40]} />;
  if (family === 3) return <coneGeometry args={[0.85, 1.7, 5]} />;
  if (family === 4) return <dodecahedronGeometry args={[0.95, 0]} />;
  if (family === 5) return <tetrahedronGeometry args={[1.15, 0]} />;
  if (family === 6) return <torusKnotGeometry args={[0.62, 0.18, 80, 10]} />;
  return <sphereGeometry args={[0.95, 32, 24]} />;
}

function Wave({ freq, hot, alive }: { freq: number; hot: boolean; alive: boolean }) {
  const geometry = useMemo(() => {
    const count = 56;
    const geo = new BufferGeometry();
    geo.setAttribute("position", new BufferAttribute(new Float32Array(count * 2 * 3), 3));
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
    const amp = (alive ? 0.34 : 0.06) * (hot ? 1.3 : 1);
    const count = 56;
    for (let i = 0; i < count; i += 1) {
      const u = i / (count - 1);
      const y = Math.sin(u * freq + clock.elapsedTime * 3.1) * amp;
      const x = -0.78 + u * 1.56;
      array[i * 6] = x;
      array[i * 6 + 1] = y + 0.045;
      array[i * 6 + 2] = 0.05;
      array[i * 6 + 3] = x;
      array[i * 6 + 4] = y - 0.045;
      array[i * 6 + 5] = 0.05;
    }
    geometry.attributes.position.needsUpdate = true;
  });
  return (
    <mesh geometry={geometry}>
      <meshBasicMaterial color={alive ? "#f4fff8" : "#ffb0a4"} side={DoubleSide} transparent opacity={0.92} />
    </mesh>
  );
}

function Motes({ count, color, radius }: { count: number; color: string; radius: number }) {
  const ref = useRef<Group>(null);
  useFrame((_, delta) => {
    if (ref.current) ref.current.rotation.y += delta * 0.7;
  });
  return (
    <group ref={ref}>
      {Array.from({ length: count }, (_, index) => {
        const angle = (index / count) * Math.PI * 2;
        return (
          <mesh key={index} position={[Math.cos(angle) * radius, Math.sin(angle * 2) * 0.35, Math.sin(angle) * radius]}>
            <sphereGeometry args={[index % 3 === 0 ? 0.05 : 0.03, 8, 8]} />
            <meshBasicMaterial color={index % 2 ? "#fff6d0" : color} />
          </mesh>
        );
      })}
    </group>
  );
}

function Shards({ color, accent }: { color: string; accent: string }) {
  const ref = useRef<Group>(null);
  useFrame(({ clock }) => {
    const node = ref.current;
    if (!node) return;
    const t = clock.elapsedTime;
    node.children.forEach((child, index) => {
      const ang = (index / node.children.length) * Math.PI * 2 + t * 0.35;
      const dist = 0.55 + (index % 5) * 0.18 + Math.sin(t * 2 + index) * 0.12;
      child.position.set(Math.cos(ang) * dist, Math.sin(t + index) * 0.35, Math.sin(ang) * dist);
      child.rotation.x += 0.01;
      child.rotation.y += 0.02;
    });
  });
  return (
    <group ref={ref}>
      {Array.from({ length: 16 }, (_, index) => (
        <mesh key={index} rotation={[index * 0.7, index * 0.4, index * 0.2]} scale={0.22 + (index % 4) * 0.05}>
          <coneGeometry args={[0.45, 1.5, 3]} />
          <meshStandardMaterial color={index % 3 === 0 ? accent : color} emissive={color} emissiveIntensity={0.85} roughness={0.2} metalness={0.15} />
        </mesh>
      ))}
    </group>
  );
}

export default function RelicScene({ echo, hot = false, rays = false }: { echo: RelicEcho; hot?: boolean; rays?: boolean }) {
  const reduce = useReducedMotion();
  return (
    <Canvas
      dpr={[1, 1.35]}
      frameloop={reduce ? "demand" : "always"}
      camera={{ position: [0, 0, 3.4], fov: 35 }}
      gl={{ alpha: true, antialias: true, powerPreference: "high-performance" }}
      onCreated={({ gl }) => gl.setClearColor(0x000000, 0)}
    >
      <Crystal echo={echo} hot={hot} rays={rays} />
    </Canvas>
  );
}
