"use client";

import { useEffect, useRef, useState } from "react";
import { View } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useReducedMotion } from "framer-motion";
import { Group, Mesh } from "three";

const STEPS = [
  { title: "The signal leaves", body: "A holder trade leaves the wallet and travels out across the chamber." },
  { title: "The echo returns", body: "The copy comes back later, thinner than the trade that sent it." },
  { title: "The copy", body: "The relic spends 20% of its own HYPE and buys the same coin." },
  { title: "Death below $10", body: "If the holder sells $ECHO under $10, the core splinters. Price alone never does this." },
  { title: "Fees to the winner", body: "What is left streams to the living Echoes, and the day's best takes the podium." },
];

function clamp01(value: number) {
  return Math.min(1, Math.max(0, value));
}

function Cam() {
  const camera = useThree((state) => state.camera);
  useFrame(() => {
    camera.position.set(0.15, 1.15, 4.15);
    camera.lookAt(0.15, 0.1, 0);
  }, 5);
  return null;
}

function StoryScene({ progress }: { progress: React.RefObject<number> }) {
  const reduce = useReducedMotion();
  const rings = useRef<Group>(null);
  const relic = useRef<Group>(null);
  const shards = useRef<Group>(null);
  const signal = useRef<Mesh>(null);
  const returning = useRef<Mesh>(null);
  const copy = useRef<Group>(null);
  const fees = useRef<Group>(null);
  const pedestal = useRef<Group>(null);

  useFrame((_, delta) => {
    const p = progress.current ?? 0;
    const outT = clamp01(p / 0.2);
    const backT = clamp01((p - 0.2) / 0.2);
    const copyT = clamp01((p - 0.4) / 0.2);
    const deathT = clamp01((p - 0.6) / 0.2);
    const feeT = clamp01((p - 0.8) / 0.2);
    if (rings.current && !reduce) rings.current.rotation.y += delta * 0.15;
    if (relic.current) {
      relic.current.visible = deathT < 0.55;
      relic.current.scale.setScalar(1 - deathT * 0.4);
      if (!reduce) relic.current.rotation.y += delta * 0.4;
    }
    if (signal.current) {
      signal.current.position.x = -0.2 + outT * 2.6;
      signal.current.scale.setScalar(0.22 + (1 - backT) * 0.16);
      signal.current.visible = outT > 0.02 && backT < 0.95;
    }
    if (returning.current) {
      returning.current.position.x = 2.4 - backT * 2.5;
      returning.current.visible = backT > 0.02 && backT < 0.98;
      returning.current.scale.setScalar(0.08 + backT * 0.06);
    }
    if (copy.current) {
      const s = copyT;
      copy.current.scale.setScalar(s);
      copy.current.visible = s > 0.02 && deathT < 0.2;
      copy.current.position.x = 1.55;
    }
    if (shards.current) {
      shards.current.visible = deathT > 0.05;
      shards.current.children.forEach((child, index) => {
        const ang = (index / shards.current!.children.length) * Math.PI * 2;
        const dist = deathT * (0.7 + (index % 3) * 0.25);
        child.position.set(Math.cos(ang) * dist, Math.sin(index) * deathT * 0.4, Math.sin(ang) * dist);
      });
    }
    if (fees.current) {
      fees.current.visible = feeT > 0.02;
      fees.current.children.forEach((child, index) => {
        const t = (feeT + index / fees.current!.children.length) % 1;
        child.position.set(-0.2 + t * 2.3, 0.4 - t * 0.15, Math.sin(index) * 0.2);
      });
    }
    if (pedestal.current) {
      pedestal.current.scale.setScalar(0.2 + feeT * 0.8);
      pedestal.current.position.x = 2.15;
    }
  });

  return (
    <>
      <Cam />
      <ambientLight intensity={0.55} />
      <pointLight position={[0, 2, 2]} intensity={16} color="#ffffff" />
      <group ref={rings} rotation={[0.7, 0, 0.2]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.35, 0.015, 10, 80]} />
          <meshBasicMaterial color="#3ee0c3" toneMapped={false} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0.4, 0.5]}>
          <torusGeometry args={[1.9, 0.012, 10, 80]} />
          <meshBasicMaterial color="#f0b429" toneMapped={false} />
        </mesh>
      </group>
      <group ref={relic}>
        <mesh>
          <torusKnotGeometry args={[0.58, 0.18, 90, 12]} />
          <meshPhysicalMaterial color="#f4fffc" transmission={1} thickness={1.2} roughness={0.05} ior={2.2} clearcoat={1} attenuationColor="#3ee0c3" attenuationDistance={0.6} />
        </mesh>
        <mesh rotation={[1.1, 0.2, 0]}>
          <torusGeometry args={[0.85, 0.02, 8, 40]} />
          <meshBasicMaterial color="#f0b429" toneMapped={false} />
        </mesh>
      </group>
      <mesh ref={signal} scale={0.01} visible={false}>
        <sphereGeometry args={[1, 16, 16]} />
        <meshBasicMaterial color="#d7fff6" toneMapped={false} />
      </mesh>
      <mesh ref={returning} position={[2.4, 0.1, 0]} scale={0.01} visible={false}>
        <sphereGeometry args={[1, 12, 12]} />
        <meshBasicMaterial color="#f0b429" toneMapped={false} />
      </mesh>
      <group ref={copy} scale={0}>
        <mesh>
          <octahedronGeometry args={[0.38, 0]} />
          <meshStandardMaterial color="#7aa2ff" emissive="#7aa2ff" emissiveIntensity={0.6} />
        </mesh>
      </group>
      <group ref={shards} visible={false}>
        {Array.from({ length: 14 }, (_, index) => (
          <mesh key={index} rotation={[index, index * 0.4, 0]}>
            <coneGeometry args={[0.08, 0.28, 3]} />
            <meshBasicMaterial color={index % 2 ? "#ff8d7a" : "#fff6c8"} toneMapped={false} />
          </mesh>
        ))}
      </group>
      <group ref={fees}>
        {Array.from({ length: 16 }, (_, index) => (
          <mesh key={index}>
            <sphereGeometry args={[0.035, 6, 6]} />
            <meshBasicMaterial color="#f0b429" toneMapped={false} />
          </mesh>
        ))}
      </group>
      <group ref={pedestal} scale={0} position={[2.15, -0.35, 0]}>
        <mesh position={[0, 0.25, 0]}>
          <cylinderGeometry args={[0.28, 0.34, 0.5, 16]} />
          <meshStandardMaterial color="#b7c2cc" metalness={0.85} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.62, 0]}>
          <sphereGeometry args={[0.12, 12, 12]} />
          <meshBasicMaterial color="#f0b429" toneMapped={false} />
        </mesh>
      </group>
    </>
  );
}

export function HowStory() {
  const reduce = useReducedMotion();
  const section = useRef<HTMLElement>(null);
  const progress = useRef(0);
  const [step, setStep] = useState(0);
  const [shown, setShown] = useState(0);

  useEffect(() => {
    const onScroll = () => {
      const node = section.current;
      if (!node) return;
      const total = node.offsetHeight - window.innerHeight;
      const top = node.getBoundingClientRect().top;
      const next = total <= 0 ? 0 : clamp01(-top / total);
      progress.current = reduce ? Math.round(next * 4) / 4 : next;
      const index = Math.min(4, Math.floor(progress.current * 5));
      setStep(index);
      setShown(progress.current);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [reduce]);

  return (
    <section id="how" ref={section} className="relative h-[460vh]" aria-label="How a signal becomes an Echo">
      <div className="sticky top-16 flex h-[calc(100svh-5rem)] flex-col gap-3 lg:top-20 lg:grid lg:h-[calc(100svh-6.5rem)] lg:grid-cols-[1fr_300px]">
        <div className="panel relative h-[46svh] overflow-hidden lg:h-auto lg:min-h-0 lg:flex-1">
          <View className="absolute inset-0" index={6}>
            <color attach="background" args={["#07141c"]} />
            <StoryScene progress={progress} />
          </View>
          <p className="absolute bottom-3 left-4 font-mono text-[10px] tracking-[0.16em] text-[#8aa39c] uppercase">
            Step {step + 1} of 5 · {Math.round(shown * 100)}%
          </p>
        </div>
        <ol className="flex gap-2 overflow-x-auto lg:flex-col lg:justify-center lg:overflow-visible">
          {STEPS.map((item, index) => (
            <li key={item.title} className={`min-w-[210px] rounded-xl border px-4 py-3 lg:min-w-0 ${index === step ? "border-[#3ee0c3] bg-[#102824]" : "border-[rgba(62,224,195,0.12)] opacity-45"}`}>
              <p className="font-mono text-[10px] tracking-[0.16em] text-[#f0b429] uppercase">0{index + 1}</p>
              <h2 className={`mt-1 font-medium tracking-tight ${index === step ? "text-2xl text-[#e7f6f2]" : "text-lg"}`}>{item.title}</h2>
              <p className={`text-sm leading-5 text-[#b7cdc6] ${index === step ? "block" : "hidden sm:block"}`}>{item.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
