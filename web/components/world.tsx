"use client";

import { useEffect } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { Preload, View } from "@react-three/drei";
import { PMREMGenerator } from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

function EnvironmentMap() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pmrem = new PMREMGenerator(gl);
    const room = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = room.texture;
    return () => {
      room.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);
  return null;
}

export function World() {
  return (
    <Canvas
      className="pointer-events-none !fixed inset-0 z-20"
      dpr={[1, 1.25]}
      gl={{ alpha: true, antialias: true, powerPreference: "high-performance" }}
      eventSource={undefined}
      onCreated={({ gl }) => gl.setClearColor(0x000000, 0)}
    >
      <View.Port />
      <EnvironmentMap />
      <Preload all />
    </Canvas>
  );
}
