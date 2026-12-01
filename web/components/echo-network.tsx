"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "framer-motion";
import { useLive } from "@/components/live-provider";

type Node = { angle: number; radius: number; speed: number; hue: [number, number, number]; holder: string };
type Beam = { to: number; born: number };

const VERT = `
attribute vec2 a_pos;
attribute vec4 a_color;
attribute float a_size;
uniform float u_point;
varying vec4 v_color;
void main() {
  gl_Position = vec4(a_pos, 0.0, 1.0);
  gl_PointSize = a_size;
  v_color = a_color;
}`;

const FRAG = `
precision mediump float;
varying vec4 v_color;
uniform float u_point;
void main() {
  if (u_point > 0.5) {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float d = dot(p, p);
    if (d > 1.0) discard;
    gl_FragColor = vec4(v_color.rgb, v_color.a * (1.0 - smoothstep(0.2, 1.0, d)));
  } else {
    gl_FragColor = v_color;
  }
}`;

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

export default function EchoNetwork() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduce = useReducedMotion();
  const { book, pulse } = useLive();
  const beams = useRef<Beam[]>([]);
  const pulseId = useRef<string | null>(null);

  useEffect(() => {
    if (!pulse || pulse.id === pulseId.current) return;
    pulseId.current = pulse.id;
    if (pulse.kind !== "copy_buy" && pulse.kind !== "copy_sell" && pulse.kind !== "spawn") return;
    const index = Math.max(0, book.echoes.findIndex((echo) => echo.holder === pulse.holder));
    beams.current.push({ to: index, born: performance.now() });
  }, [book.echoes, pulse]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl", { alpha: true, antialias: true, premultipliedAlpha: false });
    if (!gl) return;

    const vs = compile(gl, gl.VERTEX_SHADER, VERT);
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return;
    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    const stride = 7 * 4;
    const pos = gl.getAttribLocation(program, "a_pos");
    const color = gl.getAttribLocation(program, "a_color");
    const size = gl.getAttribLocation(program, "a_size");
    gl.enableVertexAttribArray(pos);
    gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(color);
    gl.vertexAttribPointer(color, 4, gl.FLOAT, false, stride, 8);
    gl.enableVertexAttribArray(size);
    gl.vertexAttribPointer(size, 1, gl.FLOAT, false, stride, 24);
    const uPoint = gl.getUniformLocation(program, "u_point");
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);

    const palette: Array<[number, number, number]> = [
      [0.84, 1, 0.29],
      [0.24, 0.88, 1],
      [0.79, 0.65, 1],
      [1, 0.69, 0.13],
    ];
    const nodes: Node[] = book.echoes.map((echo, index) => ({
      angle: (index / Math.max(1, book.echoes.length)) * Math.PI * 2,
      radius: 0.34 + (index % 3) * 0.08,
      speed: 0.18 + index * 0.04,
      hue: echo.alive ? palette[index % palette.length] : [1, 0.3, 0.42],
      holder: echo.holder,
    }));
    if (nodes.length === 0) {
      nodes.push({ angle: 0, radius: 0.4, speed: 0.2, hue: palette[0], holder: "core" });
    }

    let frame = 0;
    const draw = (now: number) => {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = Math.floor(width * ratio);
      const h = Math.floor(height * ratio);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);

      const t = reduce ? 0 : now / 1000;
      const placed = nodes.map((node, index) => {
        const angle = node.angle + t * (reduce ? 0 : node.speed);
        const breathe = reduce ? 1 : 1 + Math.sin(t * 2.2 + index) * 0.045;
        return {
          x: Math.cos(angle) * node.radius * breathe,
          y: Math.sin(angle) * node.radius * breathe * (width > height ? height / width : 1) * 1.15,
          hue: node.hue,
        };
      });

      const data: number[] = [];
      const push = (x: number, y: number, r: number, g: number, b: number, a: number, s: number) => {
        data.push(x, y, r, g, b, a, s);
      };

      for (const point of placed) {
        push(0, 0, point.hue[0], point.hue[1], point.hue[2], 0.7, 1);
        push(point.x, point.y, point.hue[0], point.hue[1], point.hue[2], 0.7, 1);
      }
      for (let index = 0; index < placed.length; index += 1) {
        const a = placed[index];
        const b = placed[(index + 1) % placed.length];
        push(a.x, a.y, 0.35, 0.9, 1, 0.45, 1);
        push(b.x, b.y, 0.84, 1, 0.4, 0.45, 1);
      }
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.DYNAMIC_DRAW);
      gl.uniform1f(uPoint, 0);
      gl.drawArrays(gl.LINES, 0, data.length / 7);

      const points: number[] = [];
      const add = (x: number, y: number, r: number, g: number, b: number, a: number, s: number) => {
        points.push(x, y, r, g, b, a, s);
      };
      const corePulse = reduce ? 1 : 1 + Math.sin(t * 3) * 0.18;
      add(0, 0, 0.84, 1, 0.29, 1, 28 * corePulse);
      add(0, 0, 0.84, 1, 0.29, 0.45, 72 * corePulse);
      for (const point of placed) {
        for (let step = 1; step <= 5; step += 1) {
          const along = step / 6;
          add(point.x * along, point.y * along, point.hue[0], point.hue[1], point.hue[2], 0.55, 7);
        }
      }
      placed.forEach((point, index) => {
        const beat = reduce ? 1 : 1 + Math.sin(t * 2.6 + index) * 0.2;
        add(point.x, point.y, point.hue[0], point.hue[1], point.hue[2], 1, 22 * beat);
        add(point.x, point.y, point.hue[0], point.hue[1], point.hue[2], 0.4, 58 * beat);
      });

      beams.current = beams.current.filter((beam) => now - beam.born < 1100);
      for (const beam of beams.current) {
        const target = placed[beam.to % placed.length];
        if (!target) continue;
        const progress = Math.min(1, (now - beam.born) / 700);
        for (let step = 0; step < 14; step += 1) {
          const along = (step / 13) * progress;
          const fade = step / 13;
          add(target.x * along, target.y * along, 0.84, 1, 0.55, 0.15 + fade * 0.8, 4 + fade * 7);
        }
      }

      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.DYNAMIC_DRAW);
      gl.uniform1f(uPoint, 1);
      gl.drawArrays(gl.POINTS, 0, points.length / 7);

      if (!reduce) frame = requestAnimationFrame(draw);
    };

    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [book.echoes, reduce]);

  return <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-hidden />;
}
