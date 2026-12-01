"use client";

import { useEffect, useRef, useState } from "react";
import { View } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useReducedMotion } from "framer-motion";
import { AdditiveBlending, BufferGeometry, Color, DoubleSide, EdgesGeometry, Group, Mesh, MeshPhysicalMaterial, PerspectiveCamera, PMREMGenerator, Vector3, type Texture } from "three";
import { ConvexGeometry } from "three/examples/jsm/geometries/ConvexGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

const STEPS = [
  { kicker: "01", title: "The signal leaves", body: "A holder trade fires a bright pulse out of the wallet." },
  { kicker: "02", title: "The echo returns", body: "A fainter wave comes back, and the relic lights." },
  { kicker: "03", title: "The copy", body: "The relic spends 20% of its HYPE into the pool." },
  { kicker: "04", title: "Death below $10", body: "The holder drops under $10. The core cracks." },
  { kicker: "05", title: "Fees to the winner", body: "Motes fill the treasury. A spotlight crowns the day." },
];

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

function clamp01(value: number) {
  return Math.min(1, Math.max(0, value));
}

function smooth(value: number) {
  const t = clamp01(value);
  return t * t * (3 - 2 * t);
}

function shardRand(index: number, salt: number) {
  const value = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453;
  return value - Math.floor(value);
}

const SHARD_COUNT = 42;
const SHARDS: { geo: BufferGeometry; edges: EdgesGeometry }[] = Array.from({ length: SHARD_COUNT }, (_, index) => {
  const points: Vector3[] = [];
  for (let corner = 0; corner < 7; corner += 1) {
    points.push(new Vector3((shardRand(index, corner) - 0.5) * 0.16, (shardRand(index, corner + 3) - 0.5) * 0.12, (shardRand(index, corner + 6) - 0.5) * 0.09));
  }
  const geo = new ConvexGeometry(points);
  return { geo, edges: new EdgesGeometry(geo, 12) };
});

const SHAFT_VERT = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }";
const SHAFT_FRAG = `
varying vec2 vUv;
void main(){
  float along = vUv.y;
  float ends = smoothstep(0.0, 0.2, along) * smoothstep(1.0, 0.58, along);
  float edge = smoothstep(0.0, 0.35, vUv.x) * smoothstep(1.0, 0.45, vUv.x);
  float alpha = ends * (0.04 + edge * 0.22);
  vec3 col = mix(vec3(1.0, 0.86, 0.45), vec3(1.0, 0.97, 0.82), along);
  gl_FragColor = vec4(col, alpha);
}
`;

const GLASS = {
  color: "#f4fffc",
  transmission: 1,
  thickness: 1.4,
  ior: 1.7,
  roughness: 0.04,
  metalness: 0,
  clearcoat: 1,
  clearcoatRoughness: 0.06,
  iridescence: 0.8,
  iridescenceIOR: 1.3,
  envMapIntensity: 1.5,
} as const;

function StoryScene({ progress }: { progress: React.RefObject<number> }) {
  const reduce = useReducedMotion();
  const camera = useThree((state) => state.camera);
  const size = useThree((state) => state.size);
  const holder = useRef<Group>(null);
  const holderGlass = useRef<MeshPhysicalMaterial>(null);
  const holderCore = useRef<Mesh>(null);
  const trail = useRef<Group>(null);
  const ring = useRef<Mesh>(null);
  const wave = useRef<Mesh>(null);
  const relic = useRef<Group>(null);
  const relicMat = useRef<MeshPhysicalMaterial>(null);
  const beam = useRef<Mesh>(null);
  const fill = useRef<Mesh>(null);
  const meniscus = useRef<Mesh>(null);
  const bubbles = useRef<Group>(null);
  const shards = useRef<Group>(null);
  const core = useRef<Mesh>(null);
  const treasury = useRef<Group>(null);
  const cracks = useRef<Group>(null);
  const flash = useRef<Mesh>(null);
  const caustic = useRef<Mesh>(null);
  const spotDust = useRef<Group>(null);
  const motes = useRef<Group>(null);
  const treasuryFill = useRef<Mesh>(null);
  const crown = useRef<Group>(null);
  const spot = useRef<Mesh>(null);
  const sparks = useRef<Group>(null);
  const halo = useRef<Mesh>(null);

  useFrame((_, delta) => {
    const p = progress.current ?? 0;
    const leave = smooth(p / 0.2);
    const back = smooth((p - 0.2) / 0.2);
    const copy = smooth((p - 0.4) / 0.2);
    const death = smooth((p - 0.6) / 0.2);
    const fees = smooth((p - 0.8) / 0.2);
    const perspective = camera as PerspectiveCamera;
    perspective.fov = 32;
    const vertical = (32 * Math.PI) / 180;
    const aspect = size.width / Math.max(1, size.height);
    const horizontal = 2 * Math.atan(Math.tan(vertical / 2) * aspect);
    const dist = 2.05 / Math.tan(horizontal / 2);
    const dolly = reduce ? 0 : Math.sin(p * Math.PI) * 0.12;
    perspective.position.set(p * 0.06, 1.05 + dolly, Math.max(6.4, dist));
    perspective.lookAt(0, 0.02, 0);
    perspective.updateProjectionMatrix();

    if (holder.current) {
      const beat = !reduce && leave > 0.02 && leave < 0.9 ? 1 + Math.sin(leave * Math.PI) * 0.08 : 1;
      holder.current.scale.setScalar(death > 0.25 ? 0.82 : beat);
    }
    if (holderGlass.current) {
      holderGlass.current.attenuationColor.set(death > 0.12 ? "#ff5a45" : "#f0b429");
      holderGlass.current.emissive.set(death > 0.12 ? "#ff2a1a" : "#f0b429");
      holderGlass.current.emissiveIntensity = death > 0.12 ? 0.85 : 0.22 + leave * 0.4;
    }
    if (holderCore.current) {
      const mat = holderCore.current.material as unknown as { color: Color; emissive: Color; emissiveIntensity: number };
      mat.color.set(death > 0.12 ? "#ff4d3a" : "#fff1c2");
      mat.emissive.set(death > 0.12 ? "#ff2a1a" : "#f0b429");
      mat.emissiveIntensity = death > 0.12 ? 3.2 : 2.2 + Math.sin(leave * Math.PI) * 1.4;
      holderCore.current.scale.setScalar(death > 0.2 ? 0.7 : 1);
    }
    if (trail.current) {
      trail.current.visible = leave > 0.04 && back < 0.18;
      trail.current.children.forEach((child, index) => {
        const t = Math.max(0, leave - index * 0.11);
        child.position.set(-0.95 + t * 0.9, 0.32 + Math.sin(t * Math.PI) * 0.12, 0.05);
        child.scale.setScalar(t > 0.03 ? 1 - index * 0.14 : 0.001);
      });
    }
    if (ring.current) {
      ring.current.visible = leave > 0.05 && leave < 0.95 && back < 0.1;
      ring.current.scale.setScalar(0.35 + leave * 1.5);
      (ring.current.material as { opacity: number }).opacity = (1 - leave) * 0.55;
    }
    if (wave.current) {
      wave.current.visible = back > 0.04 && copy < 0.4;
      wave.current.position.set(1.25 - back * 1.2, 0.34, 0);
      wave.current.scale.setScalar(0.55 + back * 0.7);
      (wave.current.material as { opacity: number }).opacity = 0.18 + back * 0.35;
    }
    if (cracks.current) {
      const show = death > 0.06 && death < 0.62 && fees < 0.15;
      cracks.current.visible = show;
      cracks.current.scale.setScalar(0.35 + death * 1.15);
      cracks.current.children.forEach((child, index) => {
        const mat = (child as Mesh).material as { opacity: number };
        mat.opacity = show ? 0.35 + Math.abs(Math.sin(death * 18 + index)) * 0.65 : 0;
      });
    }
    if (relic.current && relicMat.current) {
      const fade = fees < 0.2 ? smooth((death - 0.12) / 0.75) : 0;
      relic.current.visible = fade < 0.97;
      relic.current.scale.setScalar(1 - fade * 0.18);
      relicMat.current.transparent = true;
      relicMat.current.opacity = 1 - fade;
      relicMat.current.emissiveIntensity = Math.min(0.45, 0.08 + back * 0.28 + (fees > 0.45 ? 0.12 : 0));
      relicMat.current.attenuationColor.set(back > 0.4 ? "#7dffe8" : "#3ee0c3");
      if (!reduce) relic.current.rotation.y += delta * 0.28;
    }
    if (beam.current) {
      const span = 0.12 + copy * 0.88;
      beam.current.visible = copy > 0.05 && death < 0.18;
      beam.current.scale.set(span, 1, 1);
      beam.current.position.set(0.28 + span * 0.62, 0.32, 0);
    }
    if (fill.current && meniscus.current) {
      const level = Math.max(0.12, copy * (death > 0.45 ? 0.55 : 1), fees > 0.15 ? 0.8 : 0);
      const height = 0.08 + level * 0.9;
      fill.current.scale.set(1, height, 1);
      fill.current.position.y = -0.42 + height * 0.42;
      meniscus.current.position.y = -0.42 + height * 0.84;
    }
    if (caustic.current) {
      const mat = caustic.current.material as { uniforms?: { uTime: { value: number } } };
      if (mat.uniforms) mat.uniforms.uTime.value = reduce ? 1.2 : performance.now() / 1000;
      caustic.current.position.y = fill.current ? fill.current.position.y + 0.08 : -0.2;
    }
    if (bubbles.current) {
      const time = reduce ? 0.4 : performance.now() / 1000;
      bubbles.current.children.forEach((child, index) => {
        const phase = (time * 0.35 + index / bubbles.current!.children.length) % 1;
        child.position.set(Math.sin(index * 2.1) * 0.1, -0.38 + phase * 0.72, Math.cos(index) * 0.08);
        child.scale.setScalar(0.4 + phase * 0.8);
      });
    }
    if (shards.current) {
      shards.current.visible = death > 0.22 && fees < 0.75;
      const count = shards.current.children.length;
      shards.current.children.forEach((child, index) => {
        const y = 1 - ((index + 0.5) / count) * 2;
        const ring = Math.sqrt(Math.max(0, 1 - y * y));
        const theta = Math.PI * (3 - Math.sqrt(5)) * index;
        const reach = 0.12 + (index % 5) * 0.045;
        const dist = reach * (0.15 + Math.max(0, death - 0.18) * 1.55);
        child.position.set(Math.cos(theta) * ring * dist, y * dist * 0.9, Math.sin(theta) * ring * dist);
        child.scale.setScalar(0.55 + (index % 4) * 0.22);
        if (!reduce) {
          child.rotation.x += delta * (0.6 + (index % 4) * 0.3);
          child.rotation.y += delta * (0.8 + (index % 3) * 0.35);
        }
        const glass = child.children[0] as Mesh;
        const mat = glass.material as MeshPhysicalMaterial;
        mat.opacity = fees > 0.05 ? Math.max(0, 1 - fees) : 1;
      });
    }
    if (sparks.current) {
      sparks.current.visible = death > 0.3 && fees < 0.4;
      sparks.current.children.forEach((child, index) => {
        const theta = index * 2.4 + death * 3;
        const dist = 0.15 + death * (0.35 + (index % 4) * 0.08);
        child.position.set(Math.cos(theta) * dist, Math.sin(index) * dist * 0.6, Math.sin(theta) * dist * 0.7);
      });
    }
    if (core.current && halo.current) {
      const alive = death > 0.18 && fees < 0.22;
      const pop = alive ? Math.sin(clamp01((death - 0.18) / 0.45) * Math.PI) : 0;
      core.current.visible = alive;
      halo.current.visible = alive;
      core.current.scale.setScalar(0.85 + pop * 0.45);
      halo.current.scale.setScalar(1 + pop * 1.4);
      const mat = core.current.material as unknown as { emissiveIntensity: number };
      mat.emissiveIntensity = 1.1 + pop * 1.4;
      (halo.current.material as { opacity: number }).opacity = 0.18 + pop * 0.28;
    }
    if (treasury.current) treasury.current.visible = fees > 0.12;
    if (flash.current) {
      const burst = death > 0.4 && death < 0.62 && fees < 0.12;
      flash.current.visible = burst;
      const pop = burst ? Math.sin(clamp01((death - 0.4) / 0.22) * Math.PI) : 0;
      flash.current.scale.setScalar(0.2 + pop * 0.7);
      (flash.current.material as { opacity: number }).opacity = pop * 0.55;
    }
    if (motes.current) {
      motes.current.visible = fees > 0.04;
      motes.current.children.forEach((child, index) => {
        const count = motes.current!.children.length;
        const t = reduce ? index / count : (fees * 0.75 + index / count) % 1;
        const x = 1.05 + (0.28 - 1.05) * t;
        const y = 0.28 + (-0.48 - 0.28) * t + Math.sin(t * Math.PI) * 0.22;
        child.position.set(x, y, 0.15 + Math.sin(index) * 0.08);
        child.scale.setScalar(0.55 + Math.sin(t * Math.PI) * 0.6);
      });
    }
    if (treasuryFill.current) {
      const h = 0.15 + fees * 0.85;
      treasuryFill.current.scale.set(1, h, 1);
      treasuryFill.current.position.y = -0.08 + h * 0.08;
    }
    if (crown.current) {
      const land = smooth((fees - 0.32) / 0.45);
      crown.current.visible = fees > 0.32;
      crown.current.scale.setScalar(Math.max(0.001, land));
      crown.current.position.y = 1.15 - land * 0.22;
      if (!reduce) crown.current.rotation.y += delta * 0.35;
    }
    if (spot.current) spot.current.visible = fees > 0.4;
    if (spotDust.current) {
      spotDust.current.visible = fees > 0.4;
      const time = reduce ? 0.5 : performance.now() / 1000;
      spotDust.current.children.forEach((child, index) => {
        const t = (time * 0.28 + index / spotDust.current!.children.length) % 1;
        const ang = index * 1.9 + t * 4;
        const spread = 0.02 + t * 0.16;
        child.position.set(0.05 + Math.cos(ang) * spread, 0.85 + t * 0.85, Math.sin(ang) * spread);
        child.scale.setScalar(0.25 + Math.sin(t * Math.PI));
      });
    }
  }, 5);

  return (
    <>
      <LocalEnv />
      <fog attach="fog" args={["#07141c", 4.2, 9.5]} />
      <ambientLight intensity={0.55} />
      <pointLight position={[0.2, 2.4, 2.2]} intensity={28} color="#ffffff" distance={12} />
      <pointLight position={[-1.3, 0.4, 1.1]} intensity={14} color="#f0b429" distance={5} />
      <pointLight position={[1.3, 0.5, 1]} intensity={12} color="#3ee0c3" distance={5} />
      <pointLight position={[0, 0.3, 1.4]} intensity={8} color="#fff6c8" distance={4} />
      <mesh position={[0.1, 0.55, -3.6]}>
        <planeGeometry args={[14, 7]} />
        <shaderMaterial
          depthWrite={false}
          vertexShader={SHAFT_VERT}
          fragmentShader="varying vec2 vUv; void main(){ vec2 p = vUv * 2.0 - 1.0; float v = smoothstep(1.2, 0.05, length(p)); float h = smoothstep(0.05, 0.55, vUv.y) * smoothstep(1.0, 0.62, vUv.y); vec3 col = mix(vec3(0.008,0.012,0.016), vec3(0.02,0.045,0.05), h); col += vec3(0.015,0.04,0.038) * v * 0.4; gl_FragColor = vec4(col, 1.0); }"
        />
      </mesh>
      <mesh position={[0.1, 0.35, -2.15]}>
        <planeGeometry args={[9, 4.6]} />
        <shaderMaterial
          transparent
          depthWrite={false}
          vertexShader={SHAFT_VERT}
          fragmentShader="varying vec2 vUv; void main(){ vec2 p = vUv * 2.0 - 1.0; float d = length(p); float a = smoothstep(1.15, 0.2, d) * 0.55; vec3 col = mix(vec3(0.01,0.02,0.025), vec3(0.04,0.11,0.1), smoothstep(0.15, 0.7, vUv.y)); gl_FragColor = vec4(col, a); }"
        />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.55, 0]}>
        <circleGeometry args={[6.5, 80]} />
        <shaderMaterial
          transparent
          depthWrite={false}
          vertexShader={SHAFT_VERT}
          fragmentShader="varying vec2 vUv; void main(){ float d = distance(vUv, vec2(0.5)) * 2.0; float fade = smoothstep(1.02, 0.0, d); float gloss = pow(max(0.0, 1.0 - d * 0.8), 1.5); vec3 col = vec3(0.04, 0.05, 0.055) + vec3(0.09, 0.13, 0.11) * gloss; gl_FragColor = vec4(col, fade); }"
        />
      </mesh>
      <group ref={holder} position={[-1.05, 0.28, 0]}>
        <mesh>
          <sphereGeometry args={[0.36, 48, 48]} />
          <meshPhysicalMaterial ref={holderGlass} {...GLASS} attenuationColor="#f0b429" attenuationDistance={0.35} emissive="#f0b429" emissiveIntensity={0.25} />
        </mesh>
        <mesh ref={holderCore}>
          <sphereGeometry args={[0.16, 24, 24]} />
          <meshStandardMaterial color="#fff1c2" emissive="#f0b429" emissiveIntensity={2.4} roughness={0.3} />
        </mesh>
        <pointLight intensity={6} distance={1.6} color="#fff1c2" />
      </group>
      <mesh ref={ring} position={[-1.05, 0.28, 0]} rotation={[Math.PI / 2, 0, 0]} visible={false}>
        <torusGeometry args={[0.42, 0.02, 8, 40]} />
        <meshBasicMaterial color="#fff6c8" transparent opacity={0.6} toneMapped={false} blending={AdditiveBlending} depthWrite={false} />
      </mesh>
      <group ref={trail} visible={false}>
        {Array.from({ length: 5 }, (_, index) => (
          <mesh key={index}>
            <sphereGeometry args={[0.09, 16, 16]} />
            <meshStandardMaterial color="#fffaf0" emissive="#fff1c2" emissiveIntensity={3 - index * 0.4} roughness={0.2} />
          </mesh>
        ))}
      </group>
      <mesh ref={wave} visible={false} rotation={[Math.PI / 2.2, 0.2, 0]}>
        <torusGeometry args={[0.46, 0.035, 12, 48]} />
        <meshBasicMaterial color="#9dfff0" transparent opacity={0.4} toneMapped={false} blending={AdditiveBlending} depthWrite={false} />
      </mesh>
      <group ref={relic} position={[0, 0.32, 0]}>
        <mesh>
          <torusKnotGeometry args={[0.42, 0.14, 120, 16]} />
          <meshPhysicalMaterial ref={relicMat} {...GLASS} transparent attenuationColor="#3ee0c3" attenuationDistance={0.45} emissive="#3ee0c3" emissiveIntensity={0.2} />
        </mesh>
        <mesh rotation={[1.15, 0.25, 0.1]}>
          <torusGeometry args={[0.72, 0.018, 10, 64]} />
          <meshStandardMaterial color="#f0b429" emissive="#f0b429" emissiveIntensity={1.8} metalness={0.6} roughness={0.2} />
        </mesh>
      </group>
      <group ref={cracks} position={[0, 0.32, 0]} visible={false}>
        {Array.from({ length: 7 }, (_, index) => (
          <mesh key={index} rotation={[0.15, index * 0.85, index * 0.55]}>
            <boxGeometry args={[0.01, 0.78, 0.006]} />
            <meshBasicMaterial color={index % 2 ? "#ffd0c8" : "#ffffff"} transparent opacity={0.8} toneMapped={false} blending={AdditiveBlending} depthWrite={false} />
          </mesh>
        ))}
      </group>
      <mesh ref={halo} position={[0, 0.32, 0]} visible={false}>
        <sphereGeometry args={[0.46, 24, 24]} />
        <meshBasicMaterial color="#ff8a3a" transparent opacity={0.4} toneMapped={false} blending={AdditiveBlending} depthWrite={false} />
      </mesh>
      <mesh ref={core} position={[0, 0.32, 0]} visible={false}>
        <sphereGeometry args={[0.2, 32, 32]} />
        <meshStandardMaterial color="#ff5a18" emissive="#ff4a10" emissiveIntensity={1.8} roughness={0.4} />
      </mesh>
      <group ref={sparks} position={[0, 0.32, 0]} visible={false}>
        {Array.from({ length: 14 }, (_, index) => (
          <mesh key={index}>
            <sphereGeometry args={[0.018, 6, 6]} />
            <meshBasicMaterial color={index % 2 ? "#ffb15a" : "#fff1c2"} toneMapped={false} />
          </mesh>
        ))}
      </group>
      <mesh ref={flash} position={[0, 0.32, 0]} visible={false}>
        <sphereGeometry args={[0.2, 20, 20]} />
        <meshBasicMaterial color="#fff4ee" transparent opacity={0} toneMapped={false} blending={AdditiveBlending} depthWrite={false} />
      </mesh>
      <group ref={shards} position={[0, 0.32, 0]} visible={false}>
        {SHARDS.map(({ geo, edges }, index) => (
          <group key={index} rotation={[index * 0.5, index * 0.8, index * 0.3]}>
            <mesh geometry={geo}>
              <meshPhysicalMaterial
                color="#f4fffc"
                transmission={1}
                thickness={0.55}
                ior={2.15}
                roughness={0.03}
                clearcoat={1}
                clearcoatRoughness={0.04}
                iridescence={1}
                iridescenceIOR={1.6}
                attenuationColor={index % 4 === 0 ? "#ffb0a0" : "#9dfff0"}
                attenuationDistance={0.22}
                envMapIntensity={1.8}
                transparent
                opacity={1}
              />
            </mesh>
            <lineSegments geometry={edges}>
              <lineBasicMaterial color="#f4fffc" transparent opacity={0.9} />
            </lineSegments>
            <mesh geometry={geo} scale={0.62}>
              <meshPhysicalMaterial color="#f4fffc" transmission={1} thickness={0.3} roughness={0.05} opacity={0.28} transparent depthWrite={false} attenuationColor="#d7fff6" attenuationDistance={0.3} />
            </mesh>
          </group>
        ))}
      </group>
      <mesh ref={beam} visible={false}>
        <boxGeometry args={[1.15, 0.035, 0.035]} />
        <meshBasicMaterial color="#fff6c8" transparent opacity={0.9} toneMapped={false} blending={AdditiveBlending} depthWrite={false} />
      </mesh>
      <group position={[1.12, 0.12, 0]}>
        <mesh>
          <cylinderGeometry args={[0.28, 0.24, 0.92, 32, 1, true]} />
          <meshPhysicalMaterial {...GLASS} transparent opacity={0.45} side={DoubleSide} depthWrite={false} attenuationColor="#d7fff6" attenuationDistance={0.8} thickness={0.4} />
        </mesh>
        <mesh ref={fill} position={[0, -0.36, 0]}>
          <cylinderGeometry args={[0.2, 0.18, 0.78, 28]} />
          <meshPhysicalMaterial color="#147a68" transmission={0.62} thickness={0.7} roughness={0.04} ior={1.33} clearcoat={1} attenuationColor="#5dffd8" attenuationDistance={0.55} emissive="#1ec9ad" emissiveIntensity={1.15} />
        </mesh>
        <mesh ref={meniscus} position={[0, -0.05, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.19, 0.012, 8, 32]} />
          <meshStandardMaterial color="#d7fff6" emissive="#3ee0c3" emissiveIntensity={0.6} roughness={0.2} metalness={0.15} />
        </mesh>
        <mesh ref={caustic} position={[0, -0.2, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.16, 24]} />
          <shaderMaterial
            transparent
            depthWrite={false}
            blending={AdditiveBlending}
            uniforms={{ uTime: { value: 0 } }}
            vertexShader={SHAFT_VERT}
            fragmentShader="varying vec2 vUv; uniform float uTime; void main(){ vec2 p = vUv * 2.0 - 1.0; float r = length(p); float w = sin(r * 22.0 - uTime * 3.2) * 0.5 + 0.5; float a = smoothstep(1.0, 0.15, r) * w * 0.45; gl_FragColor = vec4(0.35, 1.0, 0.86, a); }"
          />
        </mesh>
        <group ref={bubbles}>
          {Array.from({ length: 7 }, (_, index) => (
            <mesh key={index}>
              <sphereGeometry args={[0.035, 10, 10]} />
              <meshPhysicalMaterial color="#f4fffc" transmission={1} roughness={0.02} thickness={0.1} opacity={0.8} transparent />
            </mesh>
          ))}
        </group>
        <mesh position={[0, -0.48, 0]}>
          <cylinderGeometry args={[0.3, 0.34, 0.06, 28]} />
          <meshStandardMaterial color="#9aa6b2" metalness={0.9} roughness={0.28} />
        </mesh>
      </group>
      <group ref={treasury} position={[1.15, -0.5, 0.4]} visible={false}>
        <mesh rotation={[0, 0, 0]}>
          <sphereGeometry args={[0.34, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
          <meshPhysicalMaterial {...GLASS} side={DoubleSide} attenuationColor="#f0b429" attenuationDistance={0.4} thickness={0.5} />
        </mesh>
        <mesh ref={treasuryFill} position={[0, -0.05, 0]}>
          <sphereGeometry args={[0.26, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.45]} />
          <meshStandardMaterial color="#c9842a" emissive="#f0b429" emissiveIntensity={0.7} roughness={0.25} metalness={0.35} />
        </mesh>
      </group>
      <group ref={motes} visible={false}>
        {Array.from({ length: 14 }, (_, index) => (
          <mesh key={index}>
            <sphereGeometry args={[0.035, 8, 8]} />
            <meshStandardMaterial color="#fff6c8" emissive={index % 2 ? "#fff1c2" : "#3ee0c3"} emissiveIntensity={2.2} />
          </mesh>
        ))}
      </group>
      <group ref={crown} position={[0, 1.05, 0]} visible={false}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.42, 0.045, 12, 32]} />
          <meshStandardMaterial color="#f0b429" emissive="#f0b429" emissiveIntensity={1.6} metalness={0.7} roughness={0.2} />
        </mesh>
        {Array.from({ length: 5 }, (_, index) => {
          const angle = (index / 5) * Math.PI * 2 - Math.PI / 2;
          return (
            <mesh key={index} position={[Math.cos(angle) * 0.36, 0.08, Math.sin(angle) * 0.36]}>
              <coneGeometry args={[0.06, 0.16, 4]} />
              <meshStandardMaterial color="#fff1c9" emissive="#f0b429" emissiveIntensity={1.2} metalness={0.5} roughness={0.25} />
            </mesh>
          );
        })}
      </group>
      <mesh ref={spot} visible={false} position={[0, 1.42, 0]}>
        <cylinderGeometry args={[0.03, 0.38, 1.2, 24, 1, true]} />
        <shaderMaterial transparent depthWrite={false} blending={AdditiveBlending} side={DoubleSide} vertexShader={SHAFT_VERT} fragmentShader={SHAFT_FRAG} />
      </mesh>
      <group ref={spotDust} visible={false}>
        {Array.from({ length: 16 }, (_, index) => (
          <mesh key={index}>
            <sphereGeometry args={[0.018, 6, 6]} />
            <meshBasicMaterial color={index % 2 ? "#fff6c8" : "#ffe08a"} transparent opacity={0.75} toneMapped={false} />
          </mesh>
        ))}
      </group>
    </>
  );
}

export function HowStory() {
  const reduce = useReducedMotion();
  const section = useRef<HTMLElement>(null);
  const progress = useRef(0);
  const [step, setStep] = useState(0);
  const [held, setHeld] = useState(48);
  const [chrome, setChrome] = useState(112);

  useEffect(() => {
    const bar = document.querySelector("[data-chrome]");
    if (!bar) return;
    const measure = () => setChrome(Math.ceil(bar.getBoundingClientRect().height));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(bar);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  useEffect(() => {
    const onScroll = () => {
      const node = section.current;
      if (!node) return;
      const total = node.offsetHeight - window.innerHeight;
      const next = total <= 0 ? 0 : clamp01(-node.getBoundingClientRect().top / total);
      progress.current = reduce ? Math.round(next * 4) / 4 : next;
      const nextStep = Math.min(4, Math.floor(Math.min(0.999, progress.current) * 5));
      setStep((current) => (current === nextStep ? current : nextStep));
      const dollars = progress.current < 0.6 ? 48 : Math.max(6, Math.round(48 - ((progress.current - 0.6) / 0.2) * 42));
      setHeld((current) => (current === dollars ? current : dollars));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [reduce]);

  const active = STEPS[step];

  return (
    <section id="how" ref={section} className="relative h-[520vh]" aria-label="How a signal becomes an Echo">
      <div
        className="sticky flex flex-col gap-3 lg:grid lg:grid-cols-[minmax(0,1fr)_300px]"
        style={{ top: chrome + 8, height: `calc(100svh - ${chrome + 16}px)` }}
      >
        <div className="panel flex min-h-[240px] flex-1 flex-col overflow-hidden">
          <div className="relative min-h-0 flex-1">
            <View className="absolute inset-0" index={6}>
              <color attach="background" args={["#07141c"]} />
              <StoryScene progress={progress} />
            </View>
          </div>
          <div className="flex items-end gap-4 border-t border-[rgba(62,224,195,0.16)] px-4 py-3">
            <p className="font-mono text-5xl leading-none text-[#3ee0c3] sm:text-6xl">{active.kicker}</p>
            <p className="max-w-md pb-1 text-sm leading-5 text-[#e7f6f2] sm:text-base">{active.body}</p>
            <p className={`ml-auto pb-1 font-mono text-xl tracking-tight sm:text-2xl ${held < 10 ? "text-[#ff8d7a]" : "text-[#f0b429]"}`}>Held ${held}</p>
          </div>
        </div>
        <ol className="flex gap-2 overflow-x-auto lg:flex-col lg:justify-center lg:overflow-visible">
          {STEPS.map((item, index) => (
            <li key={item.title} className={`min-w-[210px] rounded-xl border px-4 py-3 lg:min-w-0 ${index === step ? "border-[#3ee0c3] bg-[#102824]" : "border-[rgba(62,224,195,0.12)] opacity-45"}`}>
              <p className="font-mono text-[11px] tracking-[0.2em] text-[#f0b429]">{item.kicker}</p>
              <h2 className={`mt-1 font-medium tracking-tight ${index === step ? "text-xl text-[#e7f6f2] sm:text-2xl" : "text-lg"}`}>{item.title}</h2>
              <p className={`mt-1 text-sm leading-5 text-[#b7cdc6] ${index === step ? "block" : "hidden lg:block"}`}>{item.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
