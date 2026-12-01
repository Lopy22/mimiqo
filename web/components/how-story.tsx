"use client";

import { useEffect, useRef, useState } from "react";
import { View } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useReducedMotion } from "framer-motion";
import { AdditiveBlending, BufferGeometry, Color, DoubleSide, EdgesGeometry, Group, Mesh, MeshPhysicalMaterial, PerspectiveCamera, PMREMGenerator, PointLight, Vector2, Vector3, type Texture } from "three";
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
    points.push(new Vector3((shardRand(index, corner) - 0.5) * 0.2, (shardRand(index, corner + 3) - 0.5) * 0.16, (shardRand(index, corner + 6) - 0.5) * 0.15));
  }
  const geo = new ConvexGeometry(points);
  return { geo, edges: new EdgesGeometry(geo, 12) };
});

const SHAFT_VERT = `
varying vec2 vUv;
varying vec3 vN;
varying vec3 vEye;
void main(){
  vUv = uv;
  vN = normalize(normalMatrix * normal);
  vec4 viewPos = modelViewMatrix * vec4(position, 1.0);
  vEye = normalize(-viewPos.xyz);
  gl_Position = projectionMatrix * viewPos;
}
`;
const SHAFT_FRAG = `
varying vec2 vUv;
varying vec3 vN;
varying vec3 vEye;
void main(){
  float along = vUv.y;
  float vertical = (1.0 - smoothstep(0.48, 0.78, along)) * smoothstep(0.0, 0.1, along);
  float facing = abs(dot(normalize(vN), normalize(vEye)));
  float radial = smoothstep(0.0, 0.42, facing);
  float alpha = vertical * radial * 0.55;
  vec3 col = mix(vec3(1.0, 0.76, 0.3), vec3(1.0, 0.95, 0.78), along);
  gl_FragColor = vec4(col, alpha);
}
`;
const BOWL_GLASS = [
  new Vector2(0.04, -0.2),
  new Vector2(0.14, -0.16),
  new Vector2(0.22, -0.06),
  new Vector2(0.27, 0.04),
  new Vector2(0.32, 0.12),
  new Vector2(0.3, 0.145),
];
const BOWL_LIQUID = [
  new Vector2(0.02, -0.17),
  new Vector2(0.12, -0.13),
  new Vector2(0.18, -0.04),
  new Vector2(0.21, 0.01),
];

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

function StoryScene({ progress, frame }: { progress: React.RefObject<number>; frame: React.RefObject<{ w: number; h: number }> }) {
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
  const relicRing = useRef<Mesh>(null);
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
  const pool = useRef<Group>(null);
  const winner = useRef<Group>(null);
  const spot = useRef<Mesh>(null);
  const sparks = useRef<Group>(null);
  const halo = useRef<Mesh>(null);
  const flareLight = useRef<PointLight>(null);
  const wash = useRef<Mesh>(null);

  useFrame((_, delta) => {
    const p = progress.current ?? 0;
    const leave = smooth(p / 0.2);
    const back = smooth((p - 0.2) / 0.2);
    const copy = smooth((p - 0.4) / 0.2);
    const beat4 = clamp01((p - 0.6) / 0.2);
    const fees = smooth((p - 0.8) / 0.2);
    const deathExit = smooth((p - 0.76) / 0.04);
    const crossed = beat4 > 0.45;
    const crackAmt = p < 0.8 ? smooth((beat4 - 0.45) / 0.04) * (1 - smooth((beat4 - 0.54) / 0.035)) : 0;
    const burstAmt = smooth((beat4 - 0.56) / 0.1);
    const flareAmt = p < 0.8 ? Math.sin(clamp01((beat4 - 0.57) / 0.2) * Math.PI) : 0;
    const hero = p < 0.8 ? smooth((beat4 - 0.54) / 0.08) * (1 - smooth((beat4 - 0.86) / 0.1)) : 0;
    const perspective = camera as PerspectiveCamera;
    perspective.fov = 32;
    const vertical = (32 * Math.PI) / 180;
    const box = frame.current;
    const aspect = (box?.w || size.width) / Math.max(1, box?.h || size.height);
    const horizontal = 2 * Math.atan(Math.tan(vertical / 2) * aspect);
    const holderR = 0.4 * (holder.current?.scale.x ?? 1);
    const minX = -0.92 - holderR;
    const maxX = 0.98 + 0.36;
    const minY = Math.min(0.28 - holderR, -0.4);
    const maxY = Math.max(0.28 + holderR, 0.32 + 0.72, 0.62);
    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;
    const halfW = (maxX - minX) / 2 / 0.76;
    const halfH = (maxY - minY) / 2 / 0.76;
    const dist = Math.max(halfW / Math.tan(horizontal / 2), halfH / Math.tan(vertical / 2));
    const dolly = reduce ? 0 : Math.sin(p * Math.PI) * 0.04;
    const shake = reduce ? 0 : Math.sin(performance.now() * 0.05) * hero * 0.025;
    perspective.position.set(centerX + shake, centerY + 0.08 + dolly, dist);
    perspective.lookAt(centerX + shake * 0.2, centerY, 0);
    perspective.updateProjectionMatrix();

    if (holder.current) {
      const beat = !reduce && leave > 0.02 && leave < 0.9 ? 1 + Math.sin(leave * Math.PI) * 0.08 : 1;
      holder.current.visible = deathExit < 0.98;
      holder.current.scale.setScalar((crossed ? 0.86 : beat) * (1 - deathExit * 0.2));
    }
    if (holderGlass.current) {
      holderGlass.current.transparent = true;
      holderGlass.current.opacity = 1 - deathExit;
      holderGlass.current.attenuationColor.set(crossed ? "#ff8a70" : "#f0b429");
      holderGlass.current.emissive.set(crossed ? "#ff6a45" : "#f0b429");
      holderGlass.current.emissiveIntensity = (crossed ? 0.18 : 0.12 + leave * 0.16) * (1 - deathExit);
    }
    if (holderCore.current) {
      const mat = holderCore.current.material as unknown as { color: Color; emissive: Color; emissiveIntensity: number; transparent: boolean; opacity: number };
      mat.transparent = true;
      mat.opacity = 1 - deathExit;
      mat.color.set(crossed ? "#ff8a55" : "#ffe0a8");
      mat.emissive.set(crossed ? "#ff5a30" : "#f0b429");
      mat.emissiveIntensity = (crossed ? 0.85 : 1.1 + Math.sin(leave * Math.PI) * 0.4) * (1 - deathExit);
      holderCore.current.scale.setScalar(crossed ? 0.75 : 1);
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
      const show = crackAmt > 0.04;
      cracks.current.visible = show;
      cracks.current.scale.setScalar(1.05 + crackAmt * 0.2);
      cracks.current.children.forEach((child, index) => {
        const mat = (child as Mesh).material as { opacity: number };
        mat.opacity = show ? 0.35 + Math.abs(Math.sin(beat4 * 24 + index)) * 0.65 : 0;
      });
    }
    if (relic.current && relicMat.current) {
      const fade = Math.max(burstAmt, fees > 0.02 ? 1 : 0);
      relic.current.visible = fade < 0.22;
      relic.current.scale.setScalar(1 - fade * 0.08);
      relicMat.current.transparent = true;
      relicMat.current.opacity = fade < 0.22 ? 1 : 0;
      if (relicRing.current) relicRing.current.visible = fade < 0.08;
      relicMat.current.emissiveIntensity = Math.min(0.45, 0.08 + back * 0.28 + (fees > 0.45 ? 0.12 : 0));
      relicMat.current.attenuationColor.set(back > 0.4 ? "#7dffe8" : "#3ee0c3");
      if (!reduce) relic.current.rotation.y += delta * 0.28;
    }
    if (beam.current) {
      const span = 0.12 + copy * 0.88;
      beam.current.visible = copy > 0.05 && p < 0.62;
      beam.current.scale.set(span, 1, 1);
      beam.current.position.set(0.28 + span * 0.62, 0.32, 0);
    }
    if (fill.current && meniscus.current) {
      const level = Math.max(0.12, copy * (crossed ? 0.7 : 1), fees > 0.15 ? 0.85 : 0);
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
      shards.current.visible = burstAmt > 0.04 && deathExit < 0.98;
      const count = shards.current.children.length;
      shards.current.scale.setScalar(0.72 + burstAmt * 0.3);
      shards.current.children.forEach((child, index) => {
        const y = 1 - ((index + 0.5) / count) * 2;
        const ring = Math.sqrt(Math.max(0, 1 - y * y));
        const theta = Math.PI * (3 - Math.sqrt(5)) * index;
        const reach = 0.28 + (index % 5) * 0.05;
        const fly = reach * burstAmt;
        child.position.set(Math.cos(theta) * ring * fly, y * fly * 0.9, Math.sin(theta) * ring * fly);
        child.scale.setScalar((0.85 + (index % 4) * 0.28) * (1 - deathExit));
        if (!reduce && deathExit < 0.9) {
          child.rotation.x += delta * (0.5 + (index % 4) * 0.25);
          child.rotation.y += delta * (0.7 + (index % 3) * 0.3);
        }
        const glass = child.children[0] as Mesh;
        const glassMat = glass.material as MeshPhysicalMaterial;
        glassMat.opacity = 0.78 * (1 - deathExit);
        glassMat.emissiveIntensity = (1 - deathExit) * (0.35 + flareAmt * 0.45);
        const edge = child.children[1] as Mesh;
        if (edge?.material && "opacity" in edge.material) (edge.material as { opacity: number }).opacity = 0.55 * (1 - deathExit);
      });
    }
    if (sparks.current) {
      sparks.current.visible = burstAmt > 0.2 && fees < 0.08 && deathExit < 0.7;
      sparks.current.children.forEach((child, index) => {
        const theta = index * 2.4;
        const dist = 0.12 + burstAmt * (0.28 + (index % 3) * 0.08);
        child.position.set(Math.cos(theta) * dist, Math.sin(index * 1.7) * dist * 0.7, Math.sin(theta) * dist);
      });
    }
    if (core.current && halo.current && flareLight.current && wash.current) {
      const show = flareAmt > 0.02 && fees < 0.05;
      core.current.visible = show;
      halo.current.visible = show;
      wash.current.visible = show;
      core.current.scale.setScalar(0.85 + flareAmt * 0.22);
      halo.current.scale.setScalar(1.05 + flareAmt * 0.35);
      (halo.current.material as { opacity: number }).opacity = 0.05 + flareAmt * 0.1;
      (wash.current.material as { opacity: number }).opacity = flareAmt * 0.55;
      flareLight.current.intensity = show ? 2 + flareAmt * 7 : 0;
    }
    const lineup = smooth((fees - 0.02) / 0.34);
    const poolX = 0.98 + (-1.12 - 0.98) * lineup;
    const relicX = 0.02 + (1.05 - 0.02) * lineup;
    if (pool.current) pool.current.position.x = poolX;
    if (treasury.current) treasury.current.visible = fees > 0.08;
    if (winner.current) {
      winner.current.visible = fees > 0.05;
      winner.current.position.set(relicX, 0.02, -0.22);
      winner.current.scale.setScalar(0.7);
    }
    if (motes.current) {
      motes.current.visible = fees > 0.05;
      const pool = [poolX, 0.22, 0.2];
      const bowl = [0.08, -0.08, 0.4];
      const gem = [relicX - 0.02, 0.2, 0.02];
      const bowCtrl = [(poolX + 0.08) * 0.5, 0.06, 0.45];
      const gemCtrl = [(0.08 + relicX) * 0.5, 0.46, 0.28];
      const curve = (a: number[], b: number[], c: number[], t: number) => {
        const u = 1 - t;
        return [u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1], u * u * a[2] + 2 * u * t * b[2] + t * t * c[2]];
      };
      motes.current.children.forEach((child, index) => {
        const teal = index < 8;
        const slot = teal ? index : index - 8;
        const head = ((reduce ? 0.25 : performance.now() / 2600) + slot / (teal ? 8 : 12)) % 1;
        child.scale.setScalar(teal ? 1 : 1.45);
        const from = teal ? pool : bowl;
        const ctrl = teal ? bowCtrl : gemCtrl;
        const to = teal ? bowl : gem;
        const pos = curve(from, ctrl, to, head);
        child.position.set(pos[0], pos[1], pos[2]);
        child.children.forEach((ghost, trail) => {
          const behind = curve(from, ctrl, to, Math.max(0, head - (trail + 1) * 0.11));
          ghost.position.set(behind[0] - pos[0], behind[1] - pos[1], behind[2] - pos[2]);
        });
      });
    }
    if (treasuryFill.current) {
      treasuryFill.current.scale.set(1, 1, 1);
      treasuryFill.current.position.y = 0;
    }
    if (crown.current) {
      const land = smooth((fees - 0.28) / 0.4);
      crown.current.visible = fees > 0.28;
      crown.current.scale.setScalar(Math.max(0.001, land));
      crown.current.position.set(relicX, 0.72, -0.22);
      if (!reduce) crown.current.rotation.y += delta * 0.35;
    }
    if (spot.current) {
      spot.current.visible = fees > 0.32;
      spot.current.position.set(relicX, 0.95, -0.22);
    }
    if (spotDust.current) {
      spotDust.current.visible = fees > 0.32;
      const time = reduce ? 0.5 : performance.now() / 1000;
      spotDust.current.children.forEach((child, index) => {
        const t = (time * 0.28 + index / spotDust.current!.children.length) % 1;
        const ang = index * 1.9 + t * 4;
        const spread = 0.03 + t * 0.1;
        child.position.set(relicX + Math.cos(ang) * spread, 0.62 + t * 0.32, -0.22 + Math.sin(ang) * spread);
        child.scale.setScalar(0.3 + Math.sin(t * Math.PI) * 0.7);
      });
    }
  }, 5);

  return (
    <>
      <LocalEnv />
      <fog attach="fog" args={["#07141c", 3.4, 8]} />
      <ambientLight intensity={0.55} />
      <pointLight position={[0.2, 2.4, 2.2]} intensity={28} color="#ffffff" distance={12} />
      <pointLight position={[-1.3, 0.4, 1.1]} intensity={14} color="#f0b429" distance={5} />
      <pointLight position={[1.3, 0.5, 1]} intensity={12} color="#3ee0c3" distance={5} />
      <pointLight position={[0, 0.3, 1.4]} intensity={8} color="#fff6c8" distance={4} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.62, 0]}>
        <circleGeometry args={[6.5, 80]} />
        <shaderMaterial
          transparent
          depthWrite={false}
          vertexShader={SHAFT_VERT}
          fragmentShader="varying vec2 vUv; void main(){ float d = distance(vUv, vec2(0.5)) * 2.0; float fade = smoothstep(1.02, 0.0, d); float gloss = pow(max(0.0, 1.0 - d * 0.8), 1.5); vec3 col = vec3(0.04, 0.05, 0.055) + vec3(0.09, 0.13, 0.11) * gloss; gl_FragColor = vec4(col, fade); }"
        />
      </mesh>
      <mesh position={[0, 0.15, -6]} frustumCulled={false}>
        <planeGeometry args={[28, 16]} />
        <shaderMaterial
          fog={false}
          depthWrite={false}
          vertexShader={SHAFT_VERT}
          fragmentShader="varying vec2 vUv; void main(){ vec3 top = vec3(0.02, 0.05, 0.065); vec3 mid = vec3(0.055, 0.095, 0.1); vec3 bot = vec3(0.015, 0.035, 0.045); float y = vUv.y; vec3 col = mix(bot, mid, smoothstep(0.05, 0.62, y)); col = mix(col, top, smoothstep(0.48, 1.0, y)); gl_FragColor = vec4(col, 1.0); }"
        />
      </mesh>
      <group ref={holder} position={[-0.92, 0.28, 0]}>
        <mesh>
          <sphereGeometry args={[0.4, 48, 48]} />
          <meshPhysicalMaterial ref={holderGlass} {...GLASS} attenuationColor="#f0b429" attenuationDistance={0.35} emissive="#f0b429" emissiveIntensity={0.25} />
        </mesh>
        <mesh ref={holderCore}>
          <sphereGeometry args={[0.16, 24, 24]} />
          <meshStandardMaterial color="#fff1c2" emissive="#f0b429" emissiveIntensity={2.4} roughness={0.3} />
        </mesh>
        <pointLight intensity={2.2} distance={1.4} color="#ffe0a8" />
      </group>
      <mesh ref={ring} position={[-0.92, 0.28, 0]} rotation={[Math.PI / 2, 0, 0]} visible={false}>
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
          <torusKnotGeometry args={[0.46, 0.15, 120, 16]} />
          <meshPhysicalMaterial ref={relicMat} {...GLASS} transparent attenuationColor="#3ee0c3" attenuationDistance={0.45} emissive="#3ee0c3" emissiveIntensity={0.2} />
        </mesh>
        <mesh ref={relicRing} rotation={[1.15, 0.25, 0.1]}>
          <torusGeometry args={[0.58, 0.014, 10, 64]} />
          <meshStandardMaterial color="#f0b429" emissive="#f0b429" emissiveIntensity={1.8} metalness={0.6} roughness={0.2} />
        </mesh>
      </group>
      <group ref={cracks} position={[0, 0.32, 0]} visible={false}>
        {Array.from({ length: 7 }, (_, index) => (
          <mesh key={index} rotation={[index % 2 ? 0.15 : 1.2, index * 0.55, index * 0.9]}>
            <boxGeometry args={[0.03, 0.78, 0.016]} />
            <meshBasicMaterial color={index % 2 ? "#ff7a45" : "#ffe1d4"} transparent opacity={0.95} toneMapped={false} />
          </mesh>
        ))}
      </group>
      <mesh ref={halo} position={[0, 0.32, 0]} visible={false}>
        <sphereGeometry args={[0.18, 24, 24]} />
        <meshBasicMaterial color="#ff6a30" transparent opacity={0.22} toneMapped={false} blending={AdditiveBlending} depthWrite={false} />
      </mesh>
      <mesh ref={core} position={[0, 0.32, 0]} visible={false}>
        <sphereGeometry args={[0.16, 32, 32]} />
        <meshStandardMaterial color="#ff5a18" emissive="#ff3d10" emissiveIntensity={1.05} roughness={0.42} />
      </mesh>
      <pointLight ref={flareLight} position={[0, 0.32, 0.2]} color="#ff4a12" intensity={0} distance={4.2} decay={2} />
      <mesh ref={wash} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.6, 0]} visible={false}>
        <circleGeometry args={[2.1, 48]} />
        <shaderMaterial
          transparent
          depthWrite={false}
          blending={AdditiveBlending}
          vertexShader={SHAFT_VERT}
          fragmentShader="varying vec2 vUv; void main(){ float d = distance(vUv, vec2(0.5)) * 2.0; float a = pow(smoothstep(1.0, 0.0, d), 1.8); gl_FragColor = vec4(1.0, 0.62, 0.38, a * 0.28); }"
        />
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
                emissiveIntensity={0.06}
                transparent
                opacity={0.78}
                depthWrite={true}
              />
            </mesh>
            <lineSegments geometry={edges}>
              <lineBasicMaterial color="#fffaf4" transparent opacity={0.42} />
            </lineSegments>
          </group>
        ))}
      </group>
      <mesh ref={beam} visible={false}>
        <boxGeometry args={[1.15, 0.035, 0.035]} />
        <meshBasicMaterial color="#fff6c8" transparent opacity={0.9} toneMapped={false} blending={AdditiveBlending} depthWrite={false} />
      </mesh>
      <group ref={pool} position={[0.98, 0.12, 0]}>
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
      <group ref={winner} position={[0.02, -0.18, -0.28]} visible={false}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
          <circleGeometry args={[0.4, 32]} />
          <meshStandardMaterial color="#1a2228" metalness={0.95} roughness={0.35} />
        </mesh>
        <mesh position={[0, 0.1, 0]}>
          <cylinderGeometry args={[0.24, 0.34, 0.14, 28]} />
          <meshStandardMaterial color="#8d97a3" metalness={0.92} roughness={0.38} />
        </mesh>
        <mesh position={[0, 0.17, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.28, 0.014, 8, 36]} />
          <meshStandardMaterial color="#ffd56a" emissive="#ffd56a" emissiveIntensity={1.1} metalness={0.4} roughness={0.2} />
        </mesh>
        <mesh position={[0, 0.52, 0]}>
          <torusKnotGeometry args={[0.32, 0.1, 90, 12]} />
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
            attenuationColor="#ffd56a"
            attenuationDistance={0.45}
            envMapIntensity={1.6}
            emissive="#ffd56a"
            emissiveIntensity={0.22}
          />
        </mesh>
        <pointLight position={[0.2, 0.7, 0.4]} intensity={6} distance={2.2} color="#ffd56a" />
      </group>
      <group ref={treasury} position={[0, -0.4, 0.58]} visible={false}>
        <mesh>
          <latheGeometry args={[BOWL_GLASS, 40]} />
          <meshPhysicalMaterial {...GLASS} side={DoubleSide} transparent opacity={0.72} transmission={1} thickness={0.28} roughness={0.04} attenuationColor="#f4fffc" attenuationDistance={0.9} />
        </mesh>
        <mesh position={[0, 0.145, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.31, 0.012, 8, 40]} />
          <meshStandardMaterial color="#d5dee6" metalness={0.8} roughness={0.25} />
        </mesh>
        <mesh ref={treasuryFill}>
          <latheGeometry args={[BOWL_LIQUID, 36]} />
          <meshPhysicalMaterial color="#e8a232" transmission={0.18} thickness={0.4} roughness={0.08} metalness={0.4} clearcoat={1} clearcoatRoughness={0.06} ior={1.45} attenuationColor="#ffd56a" attenuationDistance={0.16} emissive="#c9842a" emissiveIntensity={0.22} />
        </mesh>
        <mesh position={[0, 0.012, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.2, 0.01, 8, 36]} />
          <meshStandardMaterial color="#fff1c2" emissive="#ffd56a" emissiveIntensity={0.7} roughness={0.15} metalness={0.25} />
        </mesh>
        <pointLight position={[0, 0.02, 0.08]} intensity={0.7} distance={0.8} color="#ffd56a" />
      </group>
      <group ref={motes} visible={false}>
        {Array.from({ length: 20 }, (_, index) => (
          <group key={index}>
            {[0, 1, 2].map((trail) => (
              <mesh key={trail}>
                <sphereGeometry args={[(index < 8 ? 0.022 : 0.03) - trail * 0.005, 8, 8]} />
                <meshBasicMaterial color={index < 8 ? "#3ee0c3" : "#fff3c4"} transparent opacity={trail === 0 ? 1 : trail === 1 ? 0.55 : 0.22} toneMapped={false} />
              </mesh>
            ))}
          </group>
        ))}
      </group>
      <group ref={crown} position={[0.02, 0.78, -0.28]} visible={false}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.34, 0.008, 8, 64]} />
          <meshBasicMaterial color="#ffd56a" transparent opacity={0.85} toneMapped={false} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.4, 0.02, 8, 48]} />
          <meshBasicMaterial color="#ffe7a3" transparent opacity={0.16} toneMapped={false} blending={AdditiveBlending} depthWrite={false} />
        </mesh>
      </group>
      <mesh ref={spot} visible={false} position={[0.02, 1.15, -0.28]}>
        <cylinderGeometry args={[0.05, 0.4, 0.85, 28, 1, true]} />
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
  const stage = useRef<HTMLDivElement>(null);
  const frame = useRef({ w: 1, h: 1 });
  const progress = useRef(0);
  const [step, setStep] = useState(0);
  const [held, setHeld] = useState("Held $50");
  const [line, setLine] = useState(STEPS[0].body);
  const [chrome, setChrome] = useState(112);

  useEffect(() => {
    const node = stage.current;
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
      const value = progress.current;
      const nextStep = Math.min(4, Math.floor(Math.min(0.999, value) * 5));
      setStep((current) => (current === nextStep ? current : nextStep));
      let nextHeld = "Held $50";
      let nextLine = STEPS[Math.min(2, nextStep)].body;
      if (value >= 0.8) {
        nextHeld = "Payout 1.80 HYPE";
        nextLine = "Motes fill the treasury. A shaft crowns a living relic.";
      } else if (value >= 0.6) {
        const t = (value - 0.6) / 0.2;
        if (t < 0.45) {
          nextHeld = `Held $${Math.max(10, Math.round(50 - (t / 0.45) * 40))}`;
          nextLine = "The balance is falling toward $10.";
        } else {
          nextHeld = "Held $9";
          nextLine = "Under $10. The core cracks.";
        }
      }
      setHeld((current) => (current === nextHeld ? current : nextHeld));
      setLine((current) => (current === nextLine ? current : nextLine));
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
          <div ref={stage} className="relative min-h-0 flex-1">
            <View className="absolute inset-0" index={6}>
              <color attach="background" args={["#07141c"]} />
              <StoryScene progress={progress} frame={frame} />
            </View>
          </div>
          <div className="flex items-end gap-4 border-t border-[rgba(62,224,195,0.16)] px-4 py-3">
            <p className="font-mono text-5xl leading-none text-[#3ee0c3] sm:text-6xl">{active.kicker}</p>
            <p className="max-w-md pb-1 text-sm leading-5 text-[#e7f6f2] sm:text-base">{line}</p>
            <p className={`ml-auto pb-1 font-mono text-xl tracking-tight sm:text-2xl ${held.startsWith("Held $9") ? "text-[#ff8d7a]" : "text-[#f0b429]"}`}>{held}</p>
          </div>
        </div>
        <ol className="flex gap-2 overflow-x-auto lg:flex-col lg:justify-center lg:overflow-visible">
          {STEPS.map((item, index) => (
            <li key={item.title} className={`min-w-[210px] rounded-xl border px-4 py-3 lg:min-w-0 ${index === step ? "border-[#3ee0c3] bg-[#102824]" : "border-[rgba(62,224,195,0.12)] opacity-45"}`}>
              <p className="font-mono text-[11px] tracking-[0.2em] text-[#f0b429]">{item.kicker}</p>
              <h2 className={`mt-1 font-medium tracking-tight ${index === step ? "text-xl text-[#e7f6f2] sm:text-2xl" : "text-lg"}`}>{item.title}</h2>
              <p className={`mt-1 text-sm leading-5 text-[#b7cdc6] ${index === step ? "block" : "hidden lg:block"}`}>{index === step ? line : item.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
