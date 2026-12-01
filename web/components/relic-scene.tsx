"use client";

import { useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { View } from "@react-three/drei";
import { useReducedMotion } from "framer-motion";
import { useEffect } from "react";
import { AdditiveBlending, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, DoubleSide, Euler, ExtrudeGeometry, Group, Matrix4, PMREMGenerator, Shape as ThreeShape, TubeGeometry, Vector2, Vector3, type PerspectiveCamera, type Texture } from "three";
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

const HALO_EULER = new Euler(1.05, 0.35, 0.2);
const HALO_MATRIX = new Matrix4().makeRotationFromEuler(HALO_EULER);

function relicSphere(rays: boolean) {
  const pts: Vector3[] = [];
  for (let i = 0; i < 16; i += 1) {
    const angle = (i / 16) * Math.PI * 2;
    pts.push(new Vector3(Math.cos(angle) * 0.72, -1.05, Math.sin(angle) * 0.72));
    const ring = new Vector3(Math.cos(angle) * 0.995, Math.sin(angle) * 0.995, 0).applyMatrix4(HALO_MATRIX);
    const mote = new Vector3(Math.cos(angle) * 1.015, Math.sin(angle) * 1.015, 0).applyMatrix4(HALO_MATRIX);
    pts.push(ring, mote);
  }
  pts.push(new Vector3(0, 0.9, 0), new Vector3(0, -0.9, 0), new Vector3(0.9, 0, 0), new Vector3(0.85, 0.85, 0));
  if (rays) {
    for (let i = 0; i < 7; i += 1) {
      const angle = (i / 7) * Math.PI;
      pts.push(new Vector3(Math.cos(angle) * 1.02, Math.sin(angle) * 1.02, -0.35));
    }
  }
  const center = new Vector3();
  for (const point of pts) center.add(point);
  center.multiplyScalar(1 / pts.length);
  let radius = 0;
  for (const point of pts) radius = Math.max(radius, point.distanceTo(center));
  radius *= 1.06;
  return { center, radius };
}

function useRelicDebug() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    setOn(new URLSearchParams(window.location.search).has("relicDebug"));
  }, []);
  return on;
}

export function Gem({ echo, hot = false, rays = false, lite = false, metalOrbit = false, tight = false, framed = true, framePriority = 0 }: { echo: RelicEcho; hot?: boolean; rays?: boolean; lite?: boolean; metalOrbit?: boolean; tight?: boolean; framed?: boolean; framePriority?: number }) {
  const group = useRef<Group>(null);
  const camera = useThree((state) => state.camera);
  const size = useThree((state) => state.size);
  const reduce = useReducedMotion();
  const debug = useRelicDebug();
  const bounds = useMemo(() => relicSphere(rays), [rays]);
  const maxScale = (echo.alive ? 1 : 0.7) * (hot ? 1.08 : 1) * (lite ? 0.85 : 1);
  useFrame(() => {
    if (!framed) return;
    const perspective = camera as PerspectiveCamera;
    perspective.fov = 36;
    const vertical = (36 * Math.PI) / 180;
    const aspect = size.width / Math.max(1, size.height);
    const horizontal = 2 * Math.atan(Math.tan(vertical / 2) * aspect);
    const phone = tight && size.width < 700;
    const fill = rays ? (phone ? 0.92 : 0.66) : 0.7;
    const span = Math.min(fill * vertical, fill * horizontal);
    const dist = (bounds.radius * maxScale) / Math.sin(span / 2);
    const center = bounds.center.clone().multiplyScalar(maxScale);
    perspective.position.set(center.x, center.y, center.z + dist);
    perspective.lookAt(center);
    perspective.updateProjectionMatrix();
  }, framePriority);
  const born = useRef(0);
  const bytes = useMemo(() => bytesOf(echo.holder), [echo.holder]);
  const family = bytes[4] === 1 ? 6 : bytes[4] === 2 ? 7 : bytes[4] === 3 ? 8 : bytes[0] % 6;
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
    <>
    <group ref={group}>
      <LocalEnv />
      <ambientLight intensity={0.6} />
      <pointLight position={[2, 3, 3]} intensity={26} color="#ffffff" />
      <pointLight position={[-2.2, -0.4, 2]} intensity={22} color={color} />
      {rays ? <Shafts color={accent} /> : null}
      <SoftGlow color={accent} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.05, 0]}>
        <circleGeometry args={[0.72, 48]} />
        <meshStandardMaterial color="#1a2228" metalness={0.95} roughness={0.35} />
      </mesh>
      <mesh position={[0, -0.92, 0]}>
        <cylinderGeometry args={[0.46, 0.62, 0.22, 32]} />
        <meshStandardMaterial color="#8d97a3" metalness={0.92} roughness={0.38} />
      </mesh>
      <mesh position={[0, -0.84, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.5, 0.025, 8, 40]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={2.4} metalness={0.4} roughness={0.2} />
      </mesh>
      {echo.alive ? <Body family={family} color={color} accent={accent} lite={lite} /> : <Shards color={color} accent={accent} />}
      {echo.alive ? <Halo color={color} tier={Math.min(6, trades)} metal={metalOrbit} /> : null}
      <Ribbon freq={4 + trades + (hot ? 3 : 0)} alive={echo.alive} hot={hot} color={accent} />
    </group>
    {debug && framed ? <FitDebug center={bounds.center.clone().multiplyScalar(maxScale)} radius={bounds.radius * maxScale} /> : null}
    </>
  );
}

function FitDebug({ center, radius }: { center: Vector3; radius: number }) {
  const frame = useRef<Group>(null);
  const size = useThree((state) => state.size);
  useFrame(({ camera }) => {
    const node = frame.current;
    const perspective = camera as PerspectiveCamera;
    if (!node) return;
    const dist = perspective.position.distanceTo(center);
    const halfH = Math.tan(((perspective.fov * Math.PI) / 180) / 2) * dist;
    const halfW = halfH * (size.width / Math.max(1, size.height));
    node.position.copy(center);
    node.scale.set(halfW * 2, halfH * 2, 1);
  });
  return (
    <group>
      <mesh position={center}>
        <sphereGeometry args={[radius, 24, 16]} />
        <meshBasicMaterial color="#ff4dff" wireframe />
      </mesh>
      <group ref={frame}>
        <mesh>
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial color="#39ffce" wireframe />
        </mesh>
      </group>
    </group>
  );
}

export function relicOf(echo: RelicEcho & { dayPnlHype?: string }): { family: number; color: string; accent: string } {
  const bytes = bytesOf(echo.holder);
  const family = bytes[4] === 1 ? 6 : bytes[4] === 2 ? 7 : bytes[4] === 3 ? 8 : bytes[0] % 6;
  const rank = rankOf({
    holder: echo.holder,
    name: "",
    echoWallet: "",
    alive: echo.alive,
    spawnedAt: "0",
    hypeBalance: "0",
    echoValueUsd: "0",
    positions: [],
    dayPnlHype: echo.dayPnlHype ?? "0",
    tradeCount: 1,
    percentLabel: "0%",
    summary: "",
  });
  return { family, color: echo.alive ? rank.color : "#ff6a5a", accent: PALETTES[bytes[2] % PALETTES.length] ?? "#f0b429" };
}

export function Body({ family, color, accent, lite, env = 1.6 }: { family: number; color: string; accent: string; lite: boolean; env?: number }) {
  return (
    <mesh>
      <Shape family={family} />
      {lite ? (
        <meshStandardMaterial color={color} emissive={accent} emissiveIntensity={0.8} roughness={0.25} metalness={0.4} />
      ) : (
        <meshPhysicalMaterial
          color="#f4fffc"
          transmission={1}
          thickness={1.5}
          ior={2.4}
          roughness={0.04}
          metalness={0}
          clearcoat={1}
          clearcoatRoughness={0.08}
          iridescence={1}
          iridescenceIOR={1.4}
          attenuationColor={color}
          attenuationDistance={0.5}
          envMapIntensity={env}
        />
      )}
    </mesh>
  );
}

function Shape({ family }: { family: number }) {
  if (family === 0) return <icosahedronGeometry args={[0.78, 2]} />;
  if (family === 1) return <octahedronGeometry args={[1.05, 0]} />;
  if (family === 2) return <torusGeometry args={[0.7, 0.26, 20, 48]} />;
  if (family === 3) return <coneGeometry args={[0.82, 1.7, 6]} />;
  if (family === 4) return <dodecahedronGeometry args={[0.92, 0]} />;
  if (family === 6) return <Spindle />;
  if (family === 7) return <StarPrism />;
  if (family === 8) return <SpiralHorn />;
  return <torusKnotGeometry args={[0.58, 0.18, 90, 12]} />;
}

function Spindle() {
  const points = useMemo(() => {
    const pts: Vector2[] = [];
    for (let i = 0; i <= 14; i += 1) {
      const t = i / 14;
      const radius = 0.12 + Math.sin(t * Math.PI) * 0.62 + Math.sin(t * Math.PI * 4) * 0.06;
      pts.push(new Vector2(Math.max(0.05, radius * 0.72), (t - 0.5) * 1.35));
    }
    return pts;
  }, []);
  return <latheGeometry args={[points, 28]} />;
}

function StarPrism() {
  const geometry = useMemo(() => {
    const shape = new ThreeShape();
    const spikes = 6;
    for (let i = 0; i < spikes * 2; i += 1) {
      const radius = i % 2 ? 0.95 : 0.38;
      const angle = (i / (spikes * 2)) * Math.PI * 2;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    shape.closePath();
    const geo = new ExtrudeGeometry(shape, { depth: 0.62, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.07, bevelSegments: 2 });
    geo.translate(0, 0, -0.31);
    geo.computeVertexNormals();
    return geo;
  }, []);
  return <primitive object={geometry} attach="geometry" />;
}

function SpiralHorn() {
  const geometry = useMemo(() => {
    const curve = new CatmullRomCurve3(
      Array.from({ length: 24 }, (_, index) => {
        const t = index / 23;
        const angle = t * Math.PI * 3.2;
        const radius = 0.12 + t * 0.62;
        return new Vector3(Math.cos(angle) * radius * 0.85, (t - 0.5) * 1.25, Math.sin(angle) * radius * 0.85);
      }),
    );
    const geo = new TubeGeometry(curve, 48, 0.16, 10, false);
    geo.computeVertexNormals();
    return geo;
  }, []);
  return <primitive object={geometry} attach="geometry" />;
}

function Shafts({ color }: { color: string }) {
  const dust = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (!dust.current) return;
    dust.current.rotation.y = clock.elapsedTime * 0.15;
    dust.current.children.forEach((child, index) => {
      const angle = index * 0.7 + clock.elapsedTime * 0.35;
      const radius = 0.85 + (index % 4) * 0.12;
      child.position.set(Math.cos(angle) * radius, Math.sin(clock.elapsedTime * 0.6 + index) * 0.8, Math.sin(angle) * radius);
    });
  });
  return (
    <group>
      {Array.from({ length: 7 }, (_, index) => (
        <mesh key={index} rotation={[0, 0, (index / 7) * Math.PI]} position={[0, 0, -0.35]}>
          <planeGeometry args={[0.045, 2.05]} />
          <meshBasicMaterial color={color} transparent opacity={0.16} depthWrite={false} blending={AdditiveBlending} />
        </mesh>
      ))}
      <group ref={dust}>
        {Array.from({ length: 36 }, (_, index) => (
          <mesh key={index}>
            <sphereGeometry args={[0.025, 6, 6]} />
            <meshBasicMaterial color={index % 2 ? "#fff6c8" : color} transparent opacity={0.85} toneMapped={false} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function SoftGlow({ color }: { color: string }) {
  const ref = useRef<Group>(null);
  useFrame(({ camera }) => {
    ref.current?.lookAt(camera.position);
  });
  return (
    <group ref={ref}>
      <mesh position={[0, 0.05, -0.15]}>
        <planeGeometry args={[1.7, 1.7]} />
        <shaderMaterial
          transparent
          depthWrite={false}
          uniforms={{ uColor: { value: new Color(color) } }}
          vertexShader="varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }"
          fragmentShader="varying vec2 vUv; uniform vec3 uColor; void main(){ vec2 p = vUv * 2.0 - 1.0; float a = smoothstep(1.0, 0.15, dot(p, p)); gl_FragColor = vec4(uColor, a * 0.42); }"
        />
      </mesh>
    </group>
  );
}

function Halo({ color, tier, metal = false }: { color: string; tier: number; metal?: boolean }) {
  const ref = useRef<Group>(null);
  useFrame((_, delta) => {
    if (ref.current) ref.current.rotation.y += delta * (metal ? 0.35 : 0.6);
  });
  return (
    <group ref={ref} rotation={metal ? [1.25, 0.15, 0.55] : [1.05, 0.35, 0.2]}>
      <mesh>
        <torusGeometry args={metal ? [1.08, 0.016, 12, 96] : [0.96, 0.035, 16, 80]} />
        <meshStandardMaterial color={metal ? "#c5d0da" : color} emissive={metal ? "#8ea0ae" : color} emissiveIntensity={metal ? 0.12 : 1.6} metalness={metal ? 0.92 : 0.7} roughness={metal ? 0.32 : 0.18} />
      </mesh>
      {Array.from({ length: 4 + tier }, (_, index) => {
        const angle = (index / (4 + tier)) * Math.PI * 2;
        return (
          <mesh key={index} position={[Math.cos(angle) * 0.96, Math.sin(angle) * 0.96, 0]}>
            <sphereGeometry args={[0.055, 10, 10]} />
            <meshBasicMaterial color={index % 2 ? "#fff6d2" : color} />
          </mesh>
        );
      })}
    </group>
  );
}

function Ribbon({ freq, alive, hot, color }: { freq: number; alive: boolean; hot: boolean; color: string }) {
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
      const x = -0.42 + u * 0.84;
      array[i * 6] = x;
      array[i * 6 + 1] = y + half;
      array[i * 6 + 2] = 0;
      array[i * 6 + 3] = x;
      array[i * 6 + 4] = y - 0.07;
      array[i * 6 + 5] = 0;
    }
    geometry.attributes.position.needsUpdate = true;
  });
  return (
    <mesh geometry={geometry}>
      <meshBasicMaterial color={alive ? color : "#ffb0a4"} side={DoubleSide} toneMapped={false} />
    </mesh>
  );
}

export function Shards({ color, accent }: { color: string; accent: string }) {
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

let nextView = 30;

export function GemView({
  echo,
  hot = false,
  rays = false,
  lite = false,
  metalOrbit = false,
  tight = false,
  className = "h-full w-full",
}: {
  echo: RelicEcho;
  hot?: boolean;
  rays?: boolean;
  lite?: boolean;
  metalOrbit?: boolean;
  tight?: boolean;
  className?: string;
}) {
  const viewIndex = useState(() => {
    nextView += 2;
    return nextView;
  })[0];
  return (
    <View className={className} index={viewIndex}>
      <Gem echo={echo} hot={hot} rays={rays} lite={lite} metalOrbit={metalOrbit} tight={tight} framePriority={viewIndex - 1} />
    </View>
  );
}
