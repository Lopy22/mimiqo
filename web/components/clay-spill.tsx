"use client";

import { Canvas } from "@react-three/fiber";
import { useReducedMotion } from "framer-motion";
import { ClayBuddy } from "@/components/clay-buddy";

export function ClaySpill({ color, alive, pop = false }: { color: string; alive: boolean; pop?: boolean }) {
  const reduce = useReducedMotion();
  return (
    <div className="pointer-events-none absolute -top-12 -right-3 z-20 h-36 w-36 sm:-right-6 sm:h-40 sm:w-40" aria-hidden>
      <Canvas
        dpr={[1, 1.25]}
        frameloop={reduce ? "demand" : "always"}
        gl={{ alpha: true, antialias: true, powerPreference: "high-performance" }}
        camera={{ position: [0, 0, 2.6], fov: 32 }}
      >
        <ambientLight intensity={0.65} />
        <directionalLight position={[2.2, 3, 2]} intensity={1.5} />
        <ClayBuddy color={color} alive={alive} pop={pop} />
      </Canvas>
    </div>
  );
}
