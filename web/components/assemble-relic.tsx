"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { View } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useReducedMotion } from "framer-motion";
import { AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, Group, Mesh, MeshPhysicalMaterial, PerspectiveCamera, PMREMGenerator, PointsMaterial, TorusKnotGeometry, Vector3, type Texture } from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { MeshSurfaceSampler } from "three/examples/jsm/math/MeshSurfaceSampler.js";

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

const COUNT = 240;
const DIAMOND = "#9be7ff";

function softPoint() {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const glow = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  glow.addColorStop(0, "rgba(255,255,255,1)");
  glow.addColorStop(0.35, "rgba(190,255,244,0.65)");
  glow.addColorStop(1, "rgba(190,255,244,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 64, 64);
  const texture = new CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

function Cam({ frame }: { frame: React.RefObject<{ w: number; h: number }> }) {
  const camera = useThree((state) => state.camera);
  const size = useThree((state) => state.size);
  useFrame(() => {
    const perspective = camera as PerspectiveCamera;
    perspective.fov = 32;
    const vertical = (32 * Math.PI) / 180;
    const box = frame.current;
    const aspect = (box?.w || size.width) / Math.max(1, box?.h || size.height);
    const horizontal = 2 * Math.atan(Math.tan(vertical / 2) * aspect);
    const radius = 1.85;
    const span = Math.min(vertical, horizontal) * 0.76;
    const dist = radius / Math.sin(span / 2);
    perspective.position.set(0, 0.05, dist);
    perspective.lookAt(0, -0.12, 0);
    perspective.updateProjectionMatrix();
  }, 17);
  return null;
}

function Assembly({ onDone }: { onDone: () => void }) {
  const reduce = useReducedMotion();
  const progress = useRef(reduce ? 1 : 0);
  const reported = useRef(false);
  const spin = useRef<Group>(null);
  const glass = useMemo(() => new MeshPhysicalMaterial({
    color: "#f4fffc",
    transmission: 1,
    thickness: 1.5,
    roughness: 0.04,
    metalness: 0,
    ior: 2.4,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    iridescence: 1,
    iridescenceIOR: 1.4,
    attenuationColor: DIAMOND,
    attenuationDistance: 0.5,
    envMapIntensity: 1.6,
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
  }), []);
  const mote = useMemo(() => new PointsMaterial({
    color: "#d7fff6",
    map: softPoint() ?? undefined,
    size: 0.055,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.85,
    blending: AdditiveBlending,
    toneMapped: false,
    depthWrite: false,
    alphaTest: 0.02,
  }), []);
  const shell = useRef<Mesh>(null);
  const knot = useMemo(() => new TorusKnotGeometry(0.58, 0.18, 90, 12), []);
  const sampled = useMemo(() => {
    const sampler = new MeshSurfaceSampler(new Mesh(knot)).build();
    const end = new Float32Array(COUNT * 3);
    const start = new Float32Array(COUNT * 3);
    const ctrl = new Float32Array(COUNT * 3);
    const point = new Vector3();
    for (let i = 0; i < COUNT; i += 1) {
      sampler.sample(point);
      end[i * 3] = point.x;
      end[i * 3 + 1] = point.y;
      end[i * 3 + 2] = point.z;
      const spin = (i / COUNT) * Math.PI * 2 * 2.2;
      const arm = 1.15;
      start[i * 3] = Math.cos(spin) * arm;
      start[i * 3 + 1] = (i / COUNT - 0.5) * 1.45;
      start[i * 3 + 2] = Math.sin(spin) * arm * 0.55;
      ctrl[i * 3] = (start[i * 3] + end[i * 3]) * 0.5 + Math.cos(spin) * 0.35;
      ctrl[i * 3 + 1] = (start[i * 3 + 1] + end[i * 3 + 1]) * 0.5 + 0.28;
      ctrl[i * 3 + 2] = (start[i * 3 + 2] + end[i * 3 + 2]) * 0.5 + Math.sin(spin) * 0.2;
    }
    return { start, end, ctrl };
  }, [knot]);
  const points = useMemo(() => {
    const geo = new BufferGeometry();
    geo.setAttribute("position", new BufferAttribute(sampled.start.slice(), 3));
    return geo;
  }, [sampled.start]);

  useFrame((_, delta) => {
    progress.current = Math.min(1, progress.current + (reduce ? 1 : delta * 0.55));
    const t = progress.current * progress.current * (3 - 2 * progress.current);
    const array = points.attributes.position.array as Float32Array;
    const u = 1 - t;
    for (let i = 0; i < COUNT; i += 1) {
      const o = i * 3;
      array[o] = u * u * sampled.start[o] + 2 * u * t * sampled.ctrl[o] + t * t * sampled.end[o];
      array[o + 1] = u * u * sampled.start[o + 1] + 2 * u * t * sampled.ctrl[o + 1] + t * t * sampled.end[o + 1];
      array[o + 2] = u * u * sampled.start[o + 2] + 2 * u * t * sampled.ctrl[o + 2] + t * t * sampled.end[o + 2];
    }
    points.attributes.position.needsUpdate = true;
    if (spin.current) spin.current.rotation.y += reduce ? 0 : delta * 0.28;
    mote.opacity = (1 - t) * 0.85;
    glass.opacity = 0.22 + t * 0.78;
    glass.transparent = t < 0.96;
    glass.depthWrite = t > 0.55;
    if (shell.current) shell.current.scale.setScalar(0.96 + t * 0.04);
    if (t > 0.97 && !reported.current) {
      reported.current = true;
      onDone();
    }
  });

  return (
    <group ref={spin} scale={1.4}>
      <points geometry={points} material={mote} />
      <mesh ref={shell} geometry={knot} material={glass} />
      <group rotation={[1.05, 0.35, 0.2]}>
        <mesh>
          <torusGeometry args={[0.96, 0.035, 16, 80]} />
          <meshStandardMaterial color={DIAMOND} emissive={DIAMOND} emissiveIntensity={1.6} metalness={0.7} roughness={0.18} />
        </mesh>
      </group>
    </group>
  );
}

export function AssembleRelic({ onDone }: { onDone: () => void }) {
  const [ready, setReady] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef({ w: 320, h: 320 });
  useEffect(() => {
    const node = box.current;
    if (!node) return;
    const measure = () => {
      const rect = node.getBoundingClientRect();
      frame.current = { w: rect.width, h: rect.height };
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);
  return (
    <div ref={box} className="h-full w-full">
    <View className="h-full w-full" index={18}>
      <Cam frame={frame} />
      <LocalEnv />
      <ambientLight intensity={0.6} />
      <pointLight position={[2, 3, 3]} intensity={26} color="#ffffff" />
      <pointLight position={[-2.2, -0.4, 2]} intensity={18} color={DIAMOND} />
      <group scale={1.4}>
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
        <meshStandardMaterial color={DIAMOND} emissive={DIAMOND} emissiveIntensity={2.4} metalness={0.4} roughness={0.2} />
      </mesh>
      </group>
      <Assembly
        onDone={() => {
          if (!ready) {
            setReady(true);
            onDone();
          }
        }}
      />
    </View>
    </div>
  );
}
