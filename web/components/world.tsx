"use client";

import { useEffect, useMemo } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Preload, View } from "@react-three/drei";
import {
  AdditiveBlending,
  FramebufferTexture,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  ShaderMaterial,
  Vector2,
  WebGLRenderTarget,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

const PASS_VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const THRESH_FRAG = `uniform sampler2D tDiffuse; varying vec2 vUv;
void main(){ vec4 c = texture2D(tDiffuse, vUv); float l = max(c.r, max(c.g, c.b)); gl_FragColor = c * smoothstep(0.82, 1.0, l); }`;
const BLUR_FRAG = `uniform sampler2D tDiffuse; uniform sampler2D tMask; uniform vec2 uDir; varying vec2 vUv;
vec4 tap(vec2 uv){ vec4 m = texture2D(tMask, uv); if (m.a < 0.03) return vec4(0.0); return texture2D(tDiffuse, uv); }
void main(){ vec4 s = vec4(0.0);
  s += tap(vUv - uDir*2.0)*0.12;
  s += tap(vUv - uDir)*0.22;
  s += tap(vUv)*0.32;
  s += tap(vUv + uDir)*0.22;
  s += tap(vUv + uDir*2.0)*0.12;
  gl_FragColor = s; }`;
const COMPOSE_FRAG = `uniform sampler2D tBloom; varying vec2 vUv;
void main(){ vec4 bloom = texture2D(tBloom, vUv); gl_FragColor = vec4(bloom.rgb, max(bloom.r, max(bloom.g, bloom.b))); }`;

function pass(fragment: string) {
  return new ShaderMaterial({
    vertexShader: PASS_VERT,
    fragmentShader: fragment,
    uniforms: { tDiffuse: { value: null }, tMask: { value: null }, tScene: { value: null }, tBloom: { value: null }, uDir: { value: new Vector2() } },
    depthTest: false,
    depthWrite: false,
  });
}

function SelectiveBloom() {
  const { gl, size } = useThree();
  const targets = useMemo(() => {
    const halfA = new WebGLRenderTarget(2, 2);
    const halfB = new WebGLRenderTarget(2, 2);
    const quad = new Mesh(new PlaneGeometry(2, 2));
    const bag = new Scene();
    bag.add(quad);
    const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const grab = new FramebufferTexture(2, 2);
    const compose = pass(COMPOSE_FRAG);
    compose.transparent = true;
    compose.blending = AdditiveBlending;
    return { halfA, halfB, quad, bag, camera, grab, threshold: pass(THRESH_FRAG), blur: pass(BLUR_FRAG), compose };
  }, []);

  useFrame(() => {
    const width = Math.max(2, Math.floor(size.width * gl.getPixelRatio()));
    const height = Math.max(2, Math.floor(size.height * gl.getPixelRatio()));
    if (targets.grab.image.width !== width || targets.halfA.width !== Math.floor(width / 2)) {
      targets.grab.image = { width, height };
      targets.grab.needsUpdate = true;
      targets.halfA.setSize(Math.floor(width / 2), Math.floor(height / 2));
      targets.halfB.setSize(Math.floor(width / 2), Math.floor(height / 2));
    }
    const { halfA, halfB, quad, bag, camera, grab, threshold, blur, compose } = targets;
    gl.setRenderTarget(null);
    gl.copyFramebufferToTexture(grab);
    gl.setScissorTest(false);
    threshold.uniforms.tDiffuse.value = grab;
    quad.material = threshold;
    gl.setRenderTarget(halfA);
    gl.setViewport(0, 0, halfA.width, halfA.height);
    gl.render(bag, camera);
    blur.uniforms.tDiffuse.value = halfA.texture;
    blur.uniforms.tMask.value = halfA.texture;
    blur.uniforms.uDir.value.set(0.8 / halfA.width, 0);
    quad.material = blur;
    gl.setRenderTarget(halfB);
    gl.render(bag, camera);
    blur.uniforms.tDiffuse.value = halfB.texture;
    blur.uniforms.tMask.value = halfB.texture;
    blur.uniforms.uDir.value.set(0, 0.8 / halfB.height);
    gl.setRenderTarget(halfA);
    gl.render(bag, camera);
    compose.uniforms.tBloom.value = halfA.texture;
    quad.material = compose;
    const clear = gl.autoClear;
    gl.autoClear = false;
    gl.setRenderTarget(null);
    gl.setViewport(0, 0, width, height);
    gl.render(bag, camera);
    gl.autoClear = clear;
  }, 50);

  return null;
}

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
      gl={{ alpha: true, antialias: true, powerPreference: "high-performance", preserveDrawingBuffer: true }}
      eventSource={undefined}
      onCreated={({ gl }) => gl.setClearColor(0x000000, 0)}
    >
      <SelectiveBloom />
      <View.Port />
      <EnvironmentMap />
      <Preload all />
    </Canvas>
  );
}
