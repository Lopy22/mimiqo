"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { View } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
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
  useFrame(() => {
    camera.position.set(0, 0.3, 3.5);
    camera.lookAt(0, 0, 0);
  }, 17);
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
    size: 0.022,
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
      const spin = (i / COUNT) * Math.PI * 2 * 5;
      const arm = 0.25 + (i / COUNT) * 1.7;
      start[i * 3] = Math.cos(spin) * arm;
      start[i * 3 + 1] = (i / COUNT - 0.5) * 2.4;
      start[i * 3 + 2] = Math.sin(spin) * arm;
    }
    return { start, end };
  }, [knot]);
  const points = useMemo(() => {
    const geo = new BufferGeometry();
    geo.setAttribute("position", new BufferAttribute(sampled.start.slice(), 3));
    return geo;
  }, [sampled.start]);

  useFrame((_, delta) => {
    const rate = reduce ? 1 : Math.min(delta, 0.05) * 1.15;
    progress.current = Math.min(1, progress.current + rate);
    const t = progress.current * progress.current * (3 - 2 * progress.current);
    const array = points.attributes.position.array as Float32Array;
    for (let i = 0; i < COUNT * 3; i += 1) {
      array[i] = sampled.start[i] + (sampled.end[i] - sampled.start[i]) * t;
    }
    points.attributes.position.needsUpdate = true;
    if (spin.current) spin.current.rotation.y += reduce ? 0 : delta * 0.35;
    const reveal = Math.min(1, Math.max(0.28, (t + 0.05) / 1.05));
    mote.opacity = 1 - reveal * 0.85;
    glass.opacity = reveal;
    glass.depthWrite = reveal > 0.72;
    if (shell.current) shell.current.scale.setScalar(0.92 + reveal * 0.08);
    if (t > 0.97 && !reported.current) {
      reported.current = true;
      onDone();
    }
  });

  return (
    <group ref={spin}>
      <points geometry={points} material={mote} />
      <mesh ref={shell} geometry={knot} material={glass} />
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
    <View className="h-full w-full" index={18}>
      <Cam />
      <LocalEnv />
      <color attach="background" args={["#07141c"]} />
      <fog attach="fog" args={["#07141c", 4.5, 9]} />
      <ambientLight intensity={0.7} />
      <pointLight position={[2, 2.2, 2.4]} intensity={26} color="#ffffff" />
      <pointLight position={[-1.6, 0.4, 1.4]} intensity={14} color="#3ee0c3" />
      <pointLight position={[0.4, -0.2, 1.6]} intensity={8} color="#f0b429" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.15, 0]}>
        <circleGeometry args={[1.5, 40]} />
        <meshStandardMaterial color="#121a20" metalness={0.9} roughness={0.3} />
      </mesh>
      <mesh position={[0, -0.95, 0]}>
        <cylinderGeometry args={[0.42, 0.58, 0.18, 28]} />
        <meshStandardMaterial color="#9aa6b2" metalness={0.88} roughness={0.32} />
      </mesh>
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
