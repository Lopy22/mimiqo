"use client";

import { useMemo, useRef } from "react";
import { useReducedMotion } from "framer-motion";
import { View } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Euler,
  Group,
  Mesh,
  Points,
  Vector3,
} from "three";
import { useLive } from "@/components/live-provider";
import type { Entry } from "@/lib/present";

const RINGS = [
  { id: "inner", r: 0.92, y: 0.08, tilt: [0.48, 0.08, 0.12] as [number, number, number], speed: 0.38, color: "#3ee0c3", count: 3 },
  { id: "mid", r: 1.32, y: -0.04, tilt: [-0.38, 0.16, -0.1] as [number, number, number], speed: -0.26, color: "#b8fff2", count: 3 },
  { id: "outer", r: 1.7, y: 0.12, tilt: [0.62, -0.08, 0.14] as [number, number, number], speed: 0.18, color: "#f0b429", count: 3 },
  { id: "far", r: 2.05, y: -0.02, tilt: [-0.22, 0.12, 0.16] as [number, number, number], speed: -0.12, color: "#7aa2ff", count: 3 },
];

const PALETTE = ["#3ee0c3", "#f0b429", "#ff5ad1", "#7aa2ff", "#ff7a45", "#e7ff6a", "#c9a6ff", "#5ce1ff"];

const SEEDS = [
  "0xa11a11a11a11a11a11a11a11a11a11a11a11a11a",
  "0xb22b22b22b22b22b22b22b22b22b22b22b22b22b",
  "0xc33c33c33c33c33c33c33c33c33c33c33c33c33c",
  "0xd44d44d44d44d44d44d44d44d44d44d44d44d44d",
  "0xe55e55e55e55e55e55e55e55e55e55e55e55e55e",
  "0xf66f66f66f66f66f66f66f66f66f66f66f66f66f",
  "0x1771771771771771771771771771771771771771",
  "0x2882882882882882882882882882882882882882",
  "0x3993993993993993993993993993993993993993",
  "0x4aa4aa4aa4aa4aa4aa4aa4aa4aa4aa4aa4aa4aa4",
  "0x5bb5bb5bb5bb5bb5bb5bb5bb5bb5bb5bb5bb5bb5",
  "0x6cc6cc6cc6cc6cc6cc6cc6cc6cc6cc6cc6cc6cc6",
];

type Mini = { holder: string; family: number; color: string; dead: boolean };

function minis(): Mini[] {
  return SEEDS.map((holder, index) => ({
    holder,
    family: index % 6,
    color: PALETTE[index % PALETTE.length] ?? "#3ee0c3",
    dead: index === 9,
  }));
}

function slotOf(index: number): { ring: number; slot: number } {
  let cursor = index;
  for (let ring = 0; ring < RINGS.length; ring += 1) {
    if (cursor < RINGS[ring].count) return { ring, slot: cursor };
    cursor -= RINGS[ring].count;
  }
  return { ring: 0, slot: 0 };
}

function relicPosition(ringIndex: number, slot: number, elapsed: number, target: Vector3) {
  const ring = RINGS[ringIndex];
  const angle = elapsed * ring.speed + (slot / ring.count) * Math.PI * 2;
  target.set(Math.cos(angle) * ring.r, 0, Math.sin(angle) * ring.r);
  target.applyEuler(new Euler(ring.tilt[0], ring.tilt[1], ring.tilt[2]));
  target.y += ring.y;
  return target;
}

function ChamberCam() {
  const camera = useThree((state) => state.camera);
  useFrame(() => {
    const perspective = camera as { fov: number; aspect: number; updateProjectionMatrix: () => void; position: { set: (x: number, y: number, z: number) => void }; lookAt: (x: number, y: number, z: number) => void };
    const node = document.querySelector("[data-stage='chamber']");
    const rect = node?.getBoundingClientRect();
    const aspect = Math.max(0.4, (rect?.width || 1) / Math.max(1, rect?.height || 1));
    perspective.fov = 32;
    perspective.aspect = aspect;
    const vertical = (32 * Math.PI) / 180;
    const horizontal = 2 * Math.atan(Math.tan(vertical / 2) * aspect);
    const half = 2.45 / 0.82;
    const dist = Math.max(half / Math.tan(vertical / 2), half / Math.tan(horizontal / 2));
    perspective.position.set(dist * 0.22, dist * 0.28, dist);
    perspective.lookAt(0, 0.12, 0);
    perspective.updateProjectionMatrix();
  }, 7);
  return null;
}

function Core() {
  const pulse = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    const s = 1 + Math.sin(clock.elapsedTime * 2.4) * 0.08;
    pulse.current?.scale.setScalar(s);
  });
  return (
    <group>
      <mesh>
        <icosahedronGeometry args={[0.22, 1]} />
        <meshStandardMaterial color="#e7fff8" emissive="#3ee0c3" emissiveIntensity={2.8} roughness={0.18} />
      </mesh>
      <mesh>
        <icosahedronGeometry args={[0.42, 1]} />
        <meshPhysicalMaterial color="#f4fffc" transmission={1} thickness={0.8} roughness={0.05} ior={1.6} attenuationColor="#3ee0c3" attenuationDistance={0.4} clearcoat={1} />
      </mesh>
      <mesh ref={pulse}>
        <sphereGeometry args={[0.62, 28, 28]} />
        <meshBasicMaterial color="#3ee0c3" transparent opacity={0.12} depthWrite={false} />
      </mesh>
      <pointLight intensity={36} distance={9} color="#d7fff6" />
      <pointLight position={[2.2, 1.6, 1.4]} intensity={16} color="#f0b429" />
      <pointLight position={[-2, -0.4, 1.2]} intensity={10} color="#7aa2ff" />
    </group>
  );
}

function OrbitRing({ ringIndex, relics, reduce }: { ringIndex: number; relics: Mini[]; reduce: boolean | null }) {
  const spin = useRef<Group>(null);
  const ring = RINGS[ringIndex];
  useFrame(({ clock }) => {
    if (spin.current) spin.current.rotation.y = reduce ? 0.4 : clock.elapsedTime * ring.speed;
  });
  return (
    <group position={[0, ring.y, 0]} rotation={ring.tilt}>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[ring.r, 0.016, 12, 140]} />
        <meshBasicMaterial color={ring.color} toneMapped={false} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[ring.r, 0.05, 10, 80]} />
        <meshBasicMaterial color={ring.color} transparent opacity={0.22} depthWrite={false} toneMapped={false} />
      </mesh>
      <group ref={spin}>
        {relics.map((relic, slot) => {
          const angle = (slot / relics.length) * Math.PI * 2;
          return (
            <group key={relic.holder} position={[Math.cos(angle) * ring.r, 0, Math.sin(angle) * ring.r]}>
              <MiniRelic relic={relic} />
            </group>
          );
        })}
      </group>
    </group>
  );
}

function MiniRelic({ relic }: { relic: Mini }) {
  const ref = useRef<Group>(null);
  useFrame((_, delta) => {
    if (ref.current) ref.current.rotation.y += delta * 0.8;
  });
  return (
    <group ref={ref} scale={0.22}>
      {relic.dead ? (
        <group>
          {Array.from({ length: 6 }, (_, index) => (
            <mesh key={index} position={[Math.cos(index) * 0.7, (index % 3) * 0.25, Math.sin(index) * 0.7]} rotation={[index, index, 0]}>
              <coneGeometry args={[0.35, 1.1, 3]} />
              <meshStandardMaterial color="#ff6a5a" emissive="#ff6a5a" emissiveIntensity={1.4} />
            </mesh>
          ))}
        </group>
      ) : (
        <mesh>
          <MiniShape family={relic.family} />
          <meshPhysicalMaterial color="#f4fffc" transmission={1} thickness={0.7} roughness={0.06} ior={1.6} clearcoat={1} attenuationColor={relic.color} attenuationDistance={0.35} emissive={relic.color} emissiveIntensity={0.35} />
        </mesh>
      )}
      <mesh rotation={[1.1, 0.2, 0]}>
        <torusGeometry args={[1.15, 0.06, 8, 32]} />
        <meshBasicMaterial color={relic.dead ? "#ff8d7a" : relic.color} transparent opacity={0.85} toneMapped={false} />
      </mesh>
    </group>
  );
}

function MiniShape({ family }: { family: number }) {
  if (family === 0) return <icosahedronGeometry args={[0.9, 0]} />;
  if (family === 1) return <octahedronGeometry args={[1, 0]} />;
  if (family === 2) return <torusGeometry args={[0.62, 0.24, 12, 24]} />;
  if (family === 3) return <dodecahedronGeometry args={[0.82, 0]} />;
  if (family === 4) return <torusKnotGeometry args={[0.48, 0.16, 48, 8]} />;
  return <octahedronGeometry args={[0.85, 1]} />;
}

const FAN_VERT = "attribute float aFade; varying float vFade; void main(){ vFade = aFade; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }";
const FAN_FRAG = `
varying float vFade;
void main(){
  vec3 col = mix(vec3(0.03, 0.22, 0.2), vec3(0.88, 1.0, 0.96), vFade);
  gl_FragColor = vec4(col, 0.16 + vFade * 0.84);
}
`;

function Sweep({ reduce }: { reduce: boolean | null }) {
  const ref = useRef<Group>(null);
  const geometry = useMemo(() => {
    const radius = 2.02;
    const arc = 1.35;
    const steps = 40;
    const positions = new Float32Array((steps + 2) * 3);
    const fade = new Float32Array(steps + 2);
    fade[0] = 0.12;
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps;
      const angle = -arc + t * arc;
      const index = i + 1;
      positions[index * 3] = Math.cos(angle) * radius;
      positions[index * 3 + 2] = Math.sin(angle) * radius;
      fade[index] = t * t;
    }
    const geo = new BufferGeometry();
    geo.setAttribute("position", new BufferAttribute(positions, 3));
    geo.setAttribute("aFade", new BufferAttribute(fade, 1));
    const index: number[] = [];
    for (let i = 0; i < steps; i += 1) index.push(0, i + 1, i + 2);
    geo.setIndex(index);
    return geo;
  }, []);
  useFrame(({ clock }) => {
    if (ref.current) ref.current.rotation.y = reduce ? 0.6 : clock.elapsedTime * 0.55;
  });
  return (
    <group ref={ref} rotation={[0.22, 0, 0.06]}>
      <mesh geometry={geometry}>
        <shaderMaterial transparent depthWrite={false} side={DoubleSide} vertexShader={FAN_VERT} fragmentShader={FAN_FRAG} />
      </mesh>
    </group>
  );
}

function Beams({ reduce }: { reduce: boolean | null }) {
  const line = useRef<Mesh>(null);
  const points = useRef<Points>(null);
  const scratch = useMemo(() => new Vector3(), []);
  const geometry = useMemo(() => {
    const geo = new BufferGeometry();
    geo.setAttribute("position", new BufferAttribute(new Float32Array(64 * 3), 3));
    return geo;
  }, []);

  useFrame(({ clock }) => {
    const elapsed = reduce ? 1.2 : clock.elapsedTime;
    const pick = Math.floor(elapsed * 0.45) % SEEDS.length;
    const { ring, slot } = slotOf(pick);
    relicPosition(ring, slot, elapsed, scratch);
    const length = Math.max(0.2, scratch.length());
    if (line.current) {
      line.current.position.copy(scratch).multiplyScalar(0.5);
      line.current.scale.set(1, length, 1);
      line.current.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), scratch.clone().normalize());
    }
    const array = geometry.attributes.position.array as Float32Array;
    for (let i = 0; i < 64; i += 1) {
      const outbound = i % 2 === 0;
      const phase = ((i / 64) + elapsed * (outbound ? 0.55 : -0.4)) % 1;
      const t = phase < 0 ? phase + 1 : phase;
      array[i * 3] = scratch.x * t;
      array[i * 3 + 1] = scratch.y * t;
      array[i * 3 + 2] = scratch.z * t;
    }
    geometry.attributes.position.needsUpdate = true;
    if (points.current) points.current.geometry = geometry;
  });

  return (
    <group>
      <mesh ref={line}>
        <cylinderGeometry args={[0.012, 0.012, 1, 6]} />
        <meshBasicMaterial color="#fff6c8" transparent opacity={0.85} toneMapped={false} />
      </mesh>
      <points ref={points} geometry={geometry}>
        <pointsMaterial color="#f0b429" size={0.055} sizeAttenuation transparent toneMapped={false} />
      </points>
    </group>
  );
}

function ChamberScene() {
  const reduce = useReducedMotion();
  const relics = useMemo(() => minis(), []);
  let cursor = 0;
  return (
    <>
      <ambientLight intensity={0.62} />
      <pointLight position={[0, 3.2, 2]} intensity={18} color="#ffffff" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.15, 0]}>
        <circleGeometry args={[2.6, 48]} />
        <meshStandardMaterial color="#10181e" metalness={0.9} roughness={0.28} envMapIntensity={1.1} />
      </mesh>
      <Sweep reduce={reduce} />
      <Core />
      {RINGS.map((ring, ringIndex) => {
        const slice = relics.slice(cursor, cursor + ring.count);
        cursor += ring.count;
        return <OrbitRing key={ring.id} ringIndex={ringIndex} relics={slice} reduce={reduce} />;
      })}
      <Beams reduce={reduce} />
    </>
  );
}

function codeOf(kind: Entry["kind"]): string {
  if (kind === "copy_buy") return "BUY";
  if (kind === "copy_sell") return "SELL";
  if (kind === "death") return "DEAD";
  if (kind === "spawn") return "BORN";
  if (kind === "claim") return "FEE";
  if (kind === "skip") return "SKIP";
  return "HOLD";
}

function brief(entry: Entry): string {
  if (entry.kind === "copy_buy") return `Bought ${entry.tokenSymbol}`;
  if (entry.kind === "copy_sell") return `Sold ${entry.tokenSymbol}`;
  if (entry.kind === "skip") return `Skipped ${entry.tokenSymbol}`;
  if (entry.kind === "death") return "Core cracked";
  if (entry.kind === "spawn") return "Echo minted";
  if (entry.kind === "claim") return "Fees claimed";
  return "Holding";
}

export function ResonanceChamber() {
  const { events, pulse, sample, hypeCopied, fees, living } = useLive();
  const log = events.slice(0, 7);
  const pools = [
    { label: "Treasury", token: "HYPE", value: fees * 0.5, max: 8, color: "#3ee0c3" },
    { label: "Living share", token: "HYPE", value: hypeCopied * 0.15, max: 6, color: "#f0b429" },
    { label: "Daily three", token: "HYPE", value: Math.max(0.4, fees * 0.1 + living * 0.08), max: 3, color: "#7aa2ff" },
  ];
  return (
    <section id="chamber" className="grid gap-3 lg:grid-cols-[220px_minmax(0,1fr)_210px]" aria-label="Resonance chamber">
      <aside className="panel relative z-30 order-2 flex max-h-[420px] flex-col gap-3 overflow-hidden p-4 lg:order-none lg:col-start-1 lg:row-start-1 lg:max-h-[640px]">
        <p className="font-mono text-[10px] tracking-[0.16em] text-[#8aa39c] uppercase">Live returns</p>
        <ol className="space-y-2 overflow-auto">
          {log.map((entry) => {
            const fresh = pulse?.id === entry.id;
            return (
              <li key={entry.id} className={`border-l-2 pl-2 ${fresh ? "border-[#f0b429]" : "border-[#1d4a44]"}`}>
                <p className="font-mono text-[10px] tracking-[0.14em] text-[#3ee0c3]">
                  {codeOf(entry.kind)} · {entry.tokenSymbol}
                  {fresh ? <span className="ml-2 text-[#f0b429]">NOW</span> : null}
                </p>
                <p className="text-sm text-[#e7f6f2]">{entry.name}</p>
                <p className="text-[12px] leading-4 text-[#d7fff6]">{brief(entry)}</p>
              </li>
            );
          })}
        </ol>
      </aside>
      <div data-stage="chamber" className="panel relative z-0 order-1 overflow-hidden lg:order-none lg:col-start-2 lg:row-start-1">
        <View className="block h-[52svh] min-h-[340px] w-full lg:h-[68svh] lg:min-h-[520px]" index={8}>
          <ChamberCam />
          <color attach="background" args={["#07141c"]} />
          <fog attach="fog" args={["#07141c", 8, 18]} />
          <ChamberScene />
        </View>
        <p className="border-t border-[rgba(62,224,195,0.15)] px-4 py-2 font-mono text-[11px] tracking-wide text-[#9fb8b2]">
          {sample ? "Preview, not the chain. " : ""}Twelve relics on four tilted rings. A sweep leaves an afterglow. A beam runs out and the motes run back.
        </p>
      </div>
      <aside className="panel relative z-30 order-3 flex flex-col gap-3 p-4 lg:order-none lg:col-start-3 lg:row-start-1">
        <p className="font-mono text-[10px] tracking-[0.16em] text-[#8aa39c] uppercase">Token pools</p>
        <div className="grid grid-cols-3 gap-2">
          {pools.map((pool) => (
            <Gauge key={pool.label} {...pool} />
          ))}
        </div>
      </aside>
    </section>
  );
}

function Gauge({ label, token, value, max, color }: { label: string; token: string; value: number; max: number; color: string }) {
  const pct = Math.max(8, Math.min(92, (value / max) * 100));
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative h-40 w-full overflow-hidden rounded-full border border-[rgba(231,246,242,0.16)] bg-[#061014]">
        <div
          className="absolute inset-x-0 bottom-0"
          style={{
            height: `${pct}%`,
            background: `linear-gradient(to top, ${color}, #fff8)`,
            boxShadow: `0 0 22px ${color}`,
          }}
        >
          <span
            className="absolute inset-x-0 top-0 h-3"
            style={{ background: `radial-gradient(120% 100% at 50% 100%, #ffffffcc, ${color} 60%, transparent)` }}
          />
        </div>
      </div>
      <p className="text-center font-mono text-[10px] leading-3 tracking-[0.12em] text-[#d7fff6] uppercase">{label}</p>
      <p className="font-mono text-[11px] text-[#f0b429] tabular-nums">{value.toFixed(2)} {token}</p>
    </div>
  );
}
