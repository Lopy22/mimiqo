"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { View } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useLayoutEffect } from "react";
import { useReducedMotion } from "framer-motion";
import { BufferAttribute, BufferGeometry, Group, Mesh, MeshPhysicalMaterial, PMREMGenerator, PointsMaterial, TorusKnotGeometry, Vector3, type Texture } from "three";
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

const COUNT = 5000;

function Cam() {
  const camera = useThree((state) => state.camera);
  useLayoutEffect(() => {
    camera.position.set(0, 0.3, 3.5);
    camera.lookAt(0, 0, 0);
  }, [camera]);
  return null;
}

function Assembly({ onDone }: { onDone: () => void }) {
  const reduce = useReducedMotion();
  const progress = useRef(reduce ? 1 : 0);
  const reported = useRef(false);
  const spin = useRef<Group>(null);
  const glass = useMemo(() => new MeshPhysicalMaterial({
    color: "#d7fff6",
    transmission: 1,
    thickness: 1.5,
    roughness: 0.04,
    metalness: 0,
    ior: 2.4,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    iridescence: 1,
    iridescenceIOR: 1.4,
    attenuationColor: "#3ee0c3",
    attenuationDistance: 0.45,
    envMapIntensity: 1.6,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  }), []);
  const mote = useMemo(() => new PointsMaterial({
    color: "#b8fff2",
    size: 0.012,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.95,
    toneMapped: false,
    depthWrite: false,
  }), []);
  const shell = useRef<Mesh>(null);
  const knot = useMemo(() => new TorusKnotGeometry(0.62, 0.2, 140, 16), []);
  const sampled = useMemo(() => {
    const sampler = new MeshSurfaceSampler(new Mesh(knot)).build();
    const end = new Float32Array(COUNT * 3);
    const start = new Float32Array(COUNT * 3);
    const point = new Vector3();
    for (let i = 0; i < COUNT; i += 1) {
      sampler.sample(point);
      end[i * 3] = point.x;
      end[i * 3 + 1] = point.y;
      end[i * 3 + 2] = point.z;
      const angle = (i * 2.399);
      const radius = 1.35 + (i % 23) * 0.045;
      start[i * 3] = Math.cos(angle) * radius;
      start[i * 3 + 1] = ((i * 17) % 100) / 28 - 1.8;
      start[i * 3 + 2] = Math.sin(angle * 0.73) * radius;
    }
    return { start, end };
  }, [knot]);
  const points = useMemo(() => {
    const geo = new BufferGeometry();
    geo.setAttribute("position", new BufferAttribute(sampled.start.slice(), 3));
    return geo;
  }, [sampled.start]);

  useFrame((_, delta) => {
    const rate = reduce ? 1 : Math.min(delta, 0.05) * 0.55;
    progress.current = Math.min(1, progress.current + rate);
    const t = progress.current * progress.current * (3 - 2 * progress.current);
    const array = points.attributes.position.array as Float32Array;
    for (let i = 0; i < COUNT * 3; i += 1) {
      array[i] = sampled.start[i] + (sampled.end[i] - sampled.start[i]) * t;
    }
    points.attributes.position.needsUpdate = true;
    if (spin.current) spin.current.rotation.y += reduce ? 0 : delta * 0.35;
    const reveal = Math.min(1, Math.max(0, (t - 0.55) / 0.35));
    mote.opacity = 1 - reveal;
    glass.opacity = reveal;
    glass.depthWrite = reveal > 0.72;
    if (shell.current) shell.current.scale.setScalar(reveal > 0.04 ? 1 : 0.001);
    if (t > 0.97 && !reported.current) {
      reported.current = true;
      onDone();
    }
  });

  return (
    <group ref={spin}>
      <points geometry={points} material={mote} />
      <mesh ref={shell} geometry={knot} material={glass} scale={0.001} />
      <mesh rotation={[1.05, 0.3, 0.15]}>
        <torusGeometry args={[1.15, 0.02, 10, 64]} />
        <meshBasicMaterial color="#f0b429" transparent opacity={0.85} toneMapped={false} />
      </mesh>
    </group>
  );
}

export function AssembleRelic({ onDone }: { onDone: () => void }) {
  const [ready, setReady] = useState(false);
  return (
    <View className="h-full w-full">
      <Cam />
      <LocalEnv />
      <color attach="background" args={["#07141c"]} />
      <ambientLight intensity={0.7} />
      <pointLight position={[2, 2, 2]} intensity={18} color="#ffffff" />
      <pointLight position={[-2, -1, 1]} intensity={10} color="#f0b429" />
      <Assembly
        onDone={() => {
          if (!ready) {
            setReady(true);
            onDone();
          }
        }}
      />
    </View>
  );
}
