"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useReducedMotion } from "framer-motion";
import type { Group } from "three";

export function ClayBuddy({
  color,
  alive,
  pop = false,
}: {
  color: string;
  alive: boolean;
  pop?: boolean;
}) {
  const ref = useRef<Group>(null);
  const reduce = useReducedMotion();
  const body = alive ? color : "#8d6a72";

  useFrame(({ clock }) => {
    const node = ref.current;
    if (!node) return;
    const t = reduce ? 1 : clock.elapsedTime;
    const born = pop && !reduce ? Math.min(1, t * 1.4) : 1;
    const squish = alive && !reduce ? 1 + Math.sin(t * 2.6) * 0.06 : 1;
    node.scale.set((born / squish) * (alive ? 1 : 0.82), born * squish * (alive ? 1 : 0.7), born);
  });

  return (
    <group ref={ref}>
      <mesh castShadow>
        <sphereGeometry args={[0.48, 32, 24]} />
        <meshPhysicalMaterial color={body} roughness={0.46} metalness={0} clearcoat={0.2} clearcoatRoughness={0.32} />
      </mesh>
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 0.16, 0.05, 0.36]}>
          <mesh>
            <sphereGeometry args={[0.12, 16, 12]} />
            <meshPhysicalMaterial color="#f4f4f8" roughness={0.22} clearcoat={0.4} />
          </mesh>
          <mesh position={[0, -0.01, 0.08]}>
            <sphereGeometry args={[0.055, 12, 10]} />
            <meshStandardMaterial color="#16161c" />
          </mesh>
        </group>
      ))}
      {pop
        ? [0.7, -0.65, 0.2].map((x, index) => (
            <mesh key={x} position={[x * 0.7, 0.35 + index * 0.15, -0.2]}>
              <sphereGeometry args={[0.16 - index * 0.02, 16, 12]} />
              <meshPhysicalMaterial color={index === 1 ? "#ff8a3d" : color} roughness={0.5} clearcoat={0.15} />
            </mesh>
          ))
        : null}
    </group>
  );
}
