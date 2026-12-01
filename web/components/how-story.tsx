"use client";

import { useEffect, useRef, useState } from "react";
import { View } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useReducedMotion } from "framer-motion";
import { AdditiveBlending, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera } from "three";

const STEPS = [
  { kicker: "01", title: "The signal leaves", body: "A holder trade fires a bright pulse out of the wallet." },
  { kicker: "02", title: "The echo returns", body: "A fainter wave comes back, and the relic lights." },
  { kicker: "03", title: "The copy", body: "The relic spends 20% of its HYPE into the pool." },
  { kicker: "04", title: "Death below $10", body: "The holder drops under $10. The core cracks." },
  { kicker: "05", title: "Fees to the winner", body: "Motes fill the treasury. A spotlight crowns the day." },
];

function clamp01(value: number) {
  return Math.min(1, Math.max(0, value));
}

function smooth(value: number) {
  const t = clamp01(value);
  return t * t * (3 - 2 * t);
}

function Cam() {
  const camera = useThree((state) => state.camera);
  useFrame(() => {
    const perspective = camera as PerspectiveCamera;
    perspective.fov = 34;
    perspective.position.set(0.1, 1.05, 7.1);
    perspective.lookAt(0.1, 0.12, 0);
    perspective.updateProjectionMatrix();
  }, 5);
  return null;
}

function StoryScene({ progress }: { progress: React.RefObject<number> }) {
  const reduce = useReducedMotion();
  const holder = useRef<Mesh>(null);
  const trail = useRef<Group>(null);
  const ring = useRef<Mesh>(null);
  const wave = useRef<Mesh>(null);
  const relic = useRef<Group>(null);
  const relicMat = useRef<MeshStandardMaterial>(null);
  const cracks = useRef<Group>(null);
  const beam = useRef<Mesh>(null);
  const fill = useRef<Mesh>(null);
  const shards = useRef<Group>(null);
  const motes = useRef<Group>(null);
  const treasury = useRef<Group>(null);
  const crown = useRef<Group>(null);
  const spot = useRef<Mesh>(null);

  useFrame((_, delta) => {
    const p = progress.current ?? 0;
    const leave = smooth(p / 0.2);
    const back = smooth((p - 0.2) / 0.2);
    const copy = smooth((p - 0.4) / 0.2);
    const death = smooth((p - 0.6) / 0.2);
    const fees = smooth((p - 0.8) / 0.2);

    if (holder.current) {
      const flash = !reduce && leave > 0.02 && leave < 0.9 ? 1 + Math.sin(leave * Math.PI) * 0.16 : 1;
      holder.current.scale.setScalar(death > 0.2 ? 0.74 : flash);
      const mat = holder.current.material as MeshBasicMaterial;
      mat.color.set(death > 0.12 ? "#ff3b30" : "#fff6c8");
    }
    if (trail.current) {
      trail.current.visible = leave > 0.03 && back < 0.22;
      trail.current.children.forEach((child, index) => {
        const t = Math.max(0, leave - index * 0.07);
        child.position.set(-1.55 + t * 1.28, 0.42 + Math.sin(t * Math.PI) * 0.08, 0);
        child.scale.setScalar(t > 0.02 ? Math.max(0.08, 0.28 - index * 0.035) : 0.001);
      });
    }
    if (ring.current) {
      ring.current.visible = leave > 0.04 && leave < 0.92 && back < 0.12;
      ring.current.scale.setScalar(0.25 + leave * 1.35);
      (ring.current.material as MeshBasicMaterial).opacity = (1 - leave) * 0.75;
    }
    if (wave.current) {
      wave.current.visible = back > 0.05 && copy < 0.35;
      wave.current.position.set(1.45 - back * 1.45, 0.4, 0);
      wave.current.scale.setScalar(0.7 + back * 0.85);
      (wave.current.material as MeshBasicMaterial).opacity = 0.35 + (1 - Math.abs(back - 0.6)) * 0.4;
    }
    if (relic.current && relicMat.current) {
      const burst = death > 0.72 && fees < 0.28;
      relic.current.visible = !burst;
      relicMat.current.emissiveIntensity = 0.12 + back * 1.7 + copy * 0.25 + (fees > 0.45 ? 0.9 : 0);
      relic.current.scale.setScalar(1);
      if (!reduce) relic.current.rotation.y += delta * 0.35;
    }
    if (cracks.current) {
      cracks.current.visible = death > 0.12 && death < 0.78 && fees < 0.15;
      const spread = 0.15 + death * 0.9;
      cracks.current.scale.setScalar(spread);
    }
    if (beam.current) {
      const span = 0.08 + copy * 0.92;
      beam.current.visible = copy > 0.04 && death < 0.22;
      beam.current.scale.set(span, 1, 1);
      beam.current.position.set(0.12 + span * 0.78, 0.38, 0);
    }
    if (fill.current) {
      const level = Math.max(copy * (death > 0.4 ? 0.72 : 1), fees > 0.2 ? 0.85 : 0);
      const height = 0.06 + level * 0.94;
      fill.current.scale.set(1, height, 1);
      fill.current.position.y = -0.46 + height * 0.46;
    }
    if (shards.current) {
      shards.current.visible = death > 0.48 && fees < 0.82;
      shards.current.children.forEach((child, index) => {
        const count = shards.current!.children.length;
        const ang = (index / count) * Math.PI * 2;
        const dist = 0.18 + death * (0.62 + (index % 3) * 0.08);
        child.position.set(Math.cos(ang) * dist, Math.sin(index * 1.3) * 0.22 + death * 0.28, Math.sin(ang) * dist * 0.55);
        child.rotation.z = ang + death;
        if (!reduce) child.rotation.x += delta * 0.35;
        const mat = (child as Mesh).material as MeshBasicMaterial;
        mat.opacity = fees > 0.08 ? Math.max(0, 1 - (fees - 0.08) / 0.7) : 1;
      });
    }
    if (motes.current) {
      motes.current.visible = fees > 0.05;
      motes.current.children.forEach((child, index) => {
        const count = motes.current!.children.length;
        const t = reduce ? index / count : (fees * 0.7 + index / count) % 1;
        const x = 1.55 + (0.72 - 1.55) * t;
        const y = 0.42 + (-0.42 - 0.42) * t + Math.sin(t * Math.PI) * 0.36;
        child.position.set(x, y, Math.sin(index * 1.7) * 0.1);
        child.scale.setScalar(0.55 + Math.sin(t * Math.PI) * 0.7);
      });
    }
    if (treasury.current) {
      treasury.current.visible = fees > 0.04;
      treasury.current.scale.set(1, 0.2 + fees * 0.8, 1);
    }
    if (crown.current) {
      const land = smooth((fees - 0.38) / 0.4);
      crown.current.visible = fees > 0.38;
      crown.current.scale.setScalar(Math.max(0.001, land));
      crown.current.position.y = 1.35 - land * 0.28;
      if (!reduce) crown.current.rotation.y += delta * 0.45;
    }
    if (spot.current) {
      spot.current.visible = fees > 0.48;
      (spot.current.material as MeshBasicMaterial).opacity = smooth((fees - 0.48) / 0.4) * 0.5;
    }
  });

  return (
    <>
      <Cam />
      <ambientLight intensity={0.6} />
      <pointLight position={[0, 2.2, 2.4]} intensity={22} color="#ffffff" />
      <pointLight position={[-1.6, 0.6, 1.2]} intensity={8} color="#f0b429" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.1, -0.92, 0]}>
        <ringGeometry args={[1.05, 1.12, 64]} />
        <meshBasicMaterial color="#1d4a44" toneMapped={false} />
      </mesh>
      <mesh ref={holder} position={[-1.62, 0.38, 0]}>
        <sphereGeometry args={[0.32, 32, 32]} />
        <meshBasicMaterial color="#fff6c8" toneMapped={false} />
      </mesh>
      <mesh ref={ring} position={[-1.62, 0.38, 0]} visible={false}>
        <torusGeometry args={[0.48, 0.025, 8, 40]} />
        <meshBasicMaterial color="#fff6c8" transparent opacity={0.7} toneMapped={false} />
      </mesh>
      <group ref={trail} visible={false}>
        {Array.from({ length: 6 }, (_, index) => (
          <mesh key={index}>
            <sphereGeometry args={[1, 16, 16]} />
            <meshBasicMaterial color={index === 0 ? "#ffffff" : "#ffe38a"} toneMapped={false} />
          </mesh>
        ))}
      </group>
      <mesh ref={wave} visible={false} rotation={[Math.PI / 2.4, 0.2, 0]}>
        <torusGeometry args={[0.42, 0.04, 10, 40]} />
        <meshBasicMaterial color="#9dfff0" transparent opacity={0.8} toneMapped={false} />
      </mesh>
      <group ref={relic} position={[0, 0.36, 0]}>
        <mesh>
          <torusKnotGeometry args={[0.46, 0.15, 90, 14]} />
          <meshStandardMaterial ref={relicMat} color="#f4fffc" emissive="#3ee0c3" emissiveIntensity={0.15} metalness={0.2} roughness={0.12} />
        </mesh>
        <mesh rotation={[1.15, 0.2, 0]}>
          <torusGeometry args={[0.78, 0.02, 8, 48]} />
          <meshBasicMaterial color="#f0b429" toneMapped={false} />
        </mesh>
      </group>
      <group ref={cracks} position={[0, 0.36, 0]} visible={false}>
        {Array.from({ length: 5 }, (_, index) => (
          <mesh key={index} rotation={[0.4, index * 1.2, index * 0.7]}>
            <boxGeometry args={[0.04, 0.7, 0.02]} />
            <meshBasicMaterial color="#ff5c45" toneMapped={false} />
          </mesh>
        ))}
      </group>
      <mesh ref={beam} visible={false}>
        <boxGeometry args={[1.55, 0.05, 0.05]} />
        <meshBasicMaterial color="#fff6c8" transparent opacity={0.95} toneMapped={false} />
      </mesh>
      <group position={[1.58, 0.18, 0]}>
        <mesh>
          <cylinderGeometry args={[0.32, 0.28, 0.98, 24, 1, true]} />
          <meshBasicMaterial color="#d7fff6" transparent opacity={0.2} side={2} depthWrite={false} />
        </mesh>
        <mesh ref={fill} position={[0, -0.42, 0]}>
          <cylinderGeometry args={[0.24, 0.22, 0.9, 20]} />
          <meshStandardMaterial color="#3ee0c3" emissive="#3ee0c3" emissiveIntensity={0.9} roughness={0.22} />
        </mesh>
      </group>
      <group ref={shards} position={[0, 0.36, 0]} visible={false}>
        {Array.from({ length: 14 }, (_, index) => (
          <mesh key={index}>
            <coneGeometry args={[0.13, 0.46, 3]} />
            <meshBasicMaterial color={index % 2 ? "#ff8d7a" : "#fff1c9"} transparent opacity={1} toneMapped={false} />
          </mesh>
        ))}
      </group>
      <group ref={motes} visible={false}>
        {Array.from({ length: 16 }, (_, index) => (
          <mesh key={index}>
            <sphereGeometry args={[0.045, 8, 8]} />
            <meshBasicMaterial color={index % 2 ? "#fff6c8" : "#3ee0c3"} toneMapped={false} />
          </mesh>
        ))}
      </group>
      <group ref={treasury} position={[0.72, -0.55, 0.2]} visible={false}>
        <mesh position={[0, 0.08, 0]}>
          <cylinderGeometry args={[0.46, 0.3, 0.22, 28]} />
          <meshStandardMaterial color="#e7c27a" emissive="#f0b429" emissiveIntensity={0.6} metalness={0.72} roughness={0.28} />
        </mesh>
        <mesh position={[0, 0.2, 0]}>
          <cylinderGeometry args={[0.34, 0.34, 0.06, 24]} />
          <meshStandardMaterial color="#fff1c9" emissive="#f0b429" emissiveIntensity={1.1} roughness={0.2} />
        </mesh>
      </group>
      <group ref={crown} position={[0, 1.2, 0]} visible={false}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.5, 0.055, 12, 32]} />
          <meshBasicMaterial color="#f0b429" toneMapped={false} />
        </mesh>
        {Array.from({ length: 5 }, (_, index) => {
          const angle = (index / 5) * Math.PI * 2 - Math.PI / 2;
          return (
            <mesh key={index} position={[Math.cos(angle) * 0.42, 0.1, Math.sin(angle) * 0.42]}>
              <coneGeometry args={[0.07, 0.2, 4]} />
              <meshBasicMaterial color="#fff1c9" toneMapped={false} />
            </mesh>
          );
        })}
      </group>
      <mesh ref={spot} visible={false} position={[0, 1.7, 0]}>
        <cylinderGeometry args={[0.06, 0.72, 1.15, 24, 1, true]} />
        <meshBasicMaterial color="#ffe38a" transparent opacity={0.55} side={2} depthWrite={false} toneMapped={false} blending={AdditiveBlending} />
      </mesh>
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
