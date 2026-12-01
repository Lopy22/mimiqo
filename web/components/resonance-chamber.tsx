"use client";

import { useEffect, useMemo, useRef } from "react";
import { useReducedMotion } from "framer-motion";
import { View } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  EdgesGeometry,
  Euler,
  Group,
  Mesh,
  PMREMGenerator,
  Points,
  Vector3,
  type Texture,
} from "three";
import { ConvexGeometry } from "three/examples/jsm/geometries/ConvexGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { useLive } from "@/components/live-provider";
import type { Entry } from "@/lib/present";

const RINGS = [
  { id: "inner", r: 1.12, y: 0.02, tilt: [0.18, 0, 0] as [number, number, number], speed: 0.28, color: "#3ee0c3", count: 3 },
  { id: "mid", r: 1.82, y: 0.0, tilt: [-0.14, 0, 0] as [number, number, number], speed: -0.18, color: "#9be7ff", count: 3 },
  { id: "outer", r: 2.52, y: 0.02, tilt: [0.1, 0, 0] as [number, number, number], speed: 0.14, color: "#ffd56a", count: 3 },
  { id: "far", r: 3.18, y: 0.0, tilt: [-0.07, 0, 0] as [number, number, number], speed: -0.08, color: "#d6ff4a", count: 3 },
];

const TIERS = ["#e8a06a", "#7ec8ff", "#f0b429", "#c6f25a", "#5ee0d0", "#ffd27a"];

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
    color: index === 9 ? "#ff4d6a" : TIERS[index % TIERS.length],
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
    const node = document.querySelector("[data-stage='chamber-view']");
    const rect = node?.getBoundingClientRect();
    const aspect = Math.max(0.55, (rect?.width || 1) / Math.max(1, rect?.height || 1));
    perspective.fov = 30;
    perspective.aspect = aspect;
    const vertical = (30 * Math.PI) / 180;
    const horizontal = 2 * Math.atan(Math.tan(vertical / 2) * aspect);
    const half = 3.65 / 0.88;
    const dist = Math.max(half / Math.tan(vertical / 2), half / Math.tan(horizontal / 2));
    perspective.position.set(0, dist * 0.96, dist * 0.26);
    perspective.lookAt(0, 0, 0);
    perspective.updateProjectionMatrix();
  }, 7);
  return null;
}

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

function Core() {
  const pulse = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    const s = 1 + Math.sin(clock.elapsedTime * 2.2) * 0.045;
    pulse.current?.scale.setScalar(s);
  });
  return (
    <group>
      <mesh>
        <sphereGeometry args={[0.13, 32, 32]} />
        <meshStandardMaterial color="#0e4f46" emissive="#1ec9ad" emissiveIntensity={0.95} roughness={0.4} />
      </mesh>
      <mesh ref={pulse}>
        <sphereGeometry args={[0.4, 64, 64]} />
        <meshPhysicalMaterial
          color="#f7fffc"
          transmission={1}
          thickness={0.55}
          roughness={0.08}
          metalness={0}
          ior={1.7}
          clearcoat={1}
          clearcoatRoughness={0.12}
          specularIntensity={0.4}
          iridescence={0.8}
          iridescenceIOR={1.3}
          attenuationColor="#bfffea"
          attenuationDistance={0.9}
          envMapIntensity={0.75}
        />
      </mesh>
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
        <torusGeometry args={[ring.r, 0.006, 8, 160]} />
        <meshBasicMaterial color={ring.color} transparent opacity={0.18} toneMapped={false} />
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

function splinterRand(index: number, salt: number) {
  const value = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453;
  return value - Math.floor(value);
}

const SPLINTERS: { geo: BufferGeometry; edges: EdgesGeometry }[] = Array.from({ length: 9 }, (_, index) => {
  const points: Vector3[] = [];
  for (let corner = 0; corner < 6; corner += 1) {
    points.push(new Vector3((splinterRand(index, corner) - 0.5) * 0.62, (splinterRand(index, corner + 3) - 0.5) * 0.34, (splinterRand(index, corner + 6) - 0.5) * 0.46));
  }
  const geo = new ConvexGeometry(points);
  return { geo, edges: new EdgesGeometry(geo, 16) };
});

function MiniRelic({ relic }: { relic: Mini }) {
  const ref = useRef<Group>(null);
  const glow = useMemo(() => new Color(relic.color), [relic.color]);
  useFrame((_, delta) => {
    if (ref.current && !relic.dead) ref.current.rotation.y += delta * 0.8;
  });
  return (
    <group ref={ref} scale={0.52}>
      {relic.dead ? <FallenPile /> : (
        <group>
          <mesh scale={0.7}>
            <MiniShape family={relic.family} />
            <meshStandardMaterial color={relic.color} emissive={relic.color} emissiveIntensity={0.7} roughness={0.6} />
          </mesh>
          <mesh>
            <MiniShape family={relic.family} />
            <meshPhysicalMaterial
              color="#f7fffc"
              transmission={1}
              thickness={0.85}
              ior={1.65}
              roughness={0.28}
              metalness={0}
              clearcoat={0.25}
              clearcoatRoughness={0.4}
              specularIntensity={0.05}
              iridescence={0.45}
              iridescenceIOR={1.25}
              attenuationColor={relic.color}
              attenuationDistance={0.2}
              envMapIntensity={0.35}
            />
          </mesh>
        </group>
      )}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.62, 0]}>
        <circleGeometry args={[1.05, 28]} />
        <shaderMaterial
          transparent
          depthWrite={false}
          blending={AdditiveBlending}
          uniforms={{ uColor: { value: glow } }}
          vertexShader="varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }"
          fragmentShader="varying vec2 vUv; uniform vec3 uColor; void main(){ vec2 p = vUv * 2.0 - 1.0; float d = dot(p, p); float a = smoothstep(1.0, 0.05, d); gl_FragColor = vec4(uColor, a * a * 0.42); }"
        />
      </mesh>
    </group>
  );
}

function FallenPile() {
  return (
    <group>
      <pointLight position={[0.1, 0.35, 0.3]} intensity={1.8} distance={2.2} decay={2} color="#ffb0a4" />
      {SPLINTERS.map(({ geo, edges }, index) => (
        <group
          key={index}
          position={[(index - 4) * 0.16, (index % 3) * 0.06, ((index % 2) - 0.5) * 0.22]}
          rotation={[index * 0.7, index * 0.45, index * 0.25]}
        >
          <mesh geometry={geo}>
            <meshPhysicalMaterial
              color="#f4fffc"
              transmission={0.86}
              ior={1.55}
              roughness={0.06}
              clearcoat={1}
              clearcoatRoughness={0.08}
              iridescence={0.4}
              iridescenceIOR={1.3}
              attenuationColor={index % 3 === 0 ? "#ffc2ad" : "#d7fff4"}
              attenuationDistance={0.42}
              thickness={0.4}
              envMapIntensity={1.3}
              emissive={index % 3 === 0 ? "#ffb089" : "#c8fff0"}
              emissiveIntensity={0.08}
              transparent
              opacity={0.82}
            />
          </mesh>
          <lineSegments geometry={edges}>
            <lineBasicMaterial color={index % 3 === 0 ? "#ffd0c4" : "#fffaf4"} transparent opacity={0.55} />
          </lineSegments>
        </group>
      ))}
    </group>
  );
}

function MiniShape({ family }: { family: number }) {
  if (family === 0) return <icosahedronGeometry args={[0.72, 2]} />;
  if (family === 1) return <torusKnotGeometry args={[0.46, 0.15, 80, 12]} />;
  if (family === 2) return <torusGeometry args={[0.58, 0.2, 20, 40]} />;
  if (family === 3) return <dodecahedronGeometry args={[0.76, 0]} />;
  if (family === 4) return <coneGeometry args={[0.64, 1.2, 6]} />;
  return <icosahedronGeometry args={[0.68, 2]} />;
}

const FAN_VERT = "attribute float aFade; varying float vFade; void main(){ vFade = aFade; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }";
const FAN_FRAG = `
varying float vFade;
void main(){
  float body = smoothstep(0.02, 0.22, vFade) * pow(vFade, 1.35);
  float head = smoothstep(0.72, 1.0, vFade);
  float alpha = body * 0.4 + head * 0.22;
  vec3 col = mix(vec3(0.22, 0.72, 0.66), vec3(0.72, 1.0, 0.94), head);
  gl_FragColor = vec4(col, alpha);
}
`;

function Sweep({ reduce }: { reduce: boolean | null }) {
  const ref = useRef<Group>(null);
  const geometry = useMemo(() => {
    const radius = 3.05;
    const arc = 2.15;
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
    <group ref={ref} position={[0, 0.22, 0]}>
      <mesh geometry={geometry} rotation={[0, -0.55, 0]} scale={1.05}>
        <shaderMaterial transparent depthWrite={false} side={DoubleSide} blending={AdditiveBlending} vertexShader={FAN_VERT} fragmentShader={FAN_FRAG} opacity={0.45} />
      </mesh>
      <mesh geometry={geometry}>
        <shaderMaterial transparent depthWrite={false} side={DoubleSide} blending={AdditiveBlending} vertexShader={FAN_VERT} fragmentShader={FAN_FRAG} />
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
        <meshBasicMaterial color="#9dfff0" transparent opacity={0.45} toneMapped={false} />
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
      <LocalEnv />
      <ambientLight intensity={0.5} />
      <hemisphereLight args={["#f7fffc", "#102028", 0.85]} />
      <pointLight position={[0.2, 2.4, 1.8]} intensity={12} color="#fffaf6" decay={2} />
      <pointLight position={[2.4, 1.1, 0.2]} intensity={7} color="#fff1c9" decay={2} />
      <pointLight position={[-2.4, 1.1, 0.2]} intensity={7} color="#d8fff6" decay={2} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.35, 0]}>
        <circleGeometry args={[8, 64]} />
        <shaderMaterial
          transparent
          depthWrite={false}
          vertexShader="varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }"
          fragmentShader="varying vec2 vUv; void main(){ float d = distance(vUv, vec2(0.5)) * 2.0; float fade = smoothstep(1.0, 0.15, d); float gloss = pow(smoothstep(0.85, 0.0, d), 1.6); vec3 col = vec3(0.03, 0.045, 0.05) + vec3(0.05, 0.08, 0.075) * gloss; gl_FragColor = vec4(col, fade * 0.85); }"
        />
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
    <section id="chamber" className="grid scroll-mt-36 gap-3 min-[960px]:grid-cols-[220px_minmax(0,1fr)_210px]" aria-label="Resonance chamber">
      <aside className="panel relative z-30 order-2 flex max-h-[420px] flex-col gap-3 overflow-hidden p-4 pt-5 min-[960px]:order-none min-[960px]:col-start-1 min-[960px]:row-start-1 min-[960px]:max-h-[640px]">
        <p className="shrink-0 font-mono text-[10px] tracking-[0.16em] text-[#8aa39c] uppercase">Live returns</p>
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
      <div className="panel relative z-0 order-1 overflow-hidden min-[960px]:order-none min-[960px]:col-start-2 min-[960px]:row-start-1">
        <div data-stage="chamber-view" className="aspect-[4/3] w-full min-[960px]:aspect-auto min-[960px]:h-[58svh] min-[960px]:min-h-[440px]">
        <View className="block h-full w-full" index={8}>
          <ChamberCam />
          <color attach="background" args={["#07141c"]} />
          <fog attach="fog" args={["#07141c", 18, 46]} />
          <ChamberScene />
        </View>
        </div>
        <p className="border-t border-[rgba(62,224,195,0.15)] px-4 py-2 font-mono text-[11px] tracking-wide text-[#9fb8b2]">
          {sample ? "Preview, not the chain. " : ""}Twelve relics on four tilted rings. A sweep leaves an afterglow. A beam runs out and the motes run back.
        </p>
      </div>
      <aside className="panel relative z-30 order-3 flex flex-col gap-3 p-4 pt-5 min-[960px]:order-none min-[960px]:col-start-3 min-[960px]:row-start-1">
        <p className="shrink-0 font-mono text-[10px] tracking-[0.16em] text-[#8aa39c] uppercase">Token pools</p>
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
