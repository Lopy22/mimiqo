"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

type Mode = "auto" | "day" | "night";

type AtmosphereValue = {
  mode: Mode;
  night: boolean;
  sound: boolean;
  setMode: (mode: Mode) => void;
  setSound: (on: boolean) => void;
  blip: () => void;
  thock: () => void;
};

const AtmosphereContext = createContext<AtmosphereValue | null>(null);

export function useAtmosphere(): AtmosphereValue {
  const value = useContext(AtmosphereContext);
  if (!value) throw new Error("useAtmosphere must sit inside Atmosphere");
  return value;
}

export function utcNight(now = new Date()): boolean {
  const hour = now.getUTCHours() + now.getUTCMinutes() / 60;
  return hour < 6 || hour >= 18;
}

export function Atmosphere({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<Mode>("auto");
  const [sound, setSound] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => setTick((value) => value + 1), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const night = mode === "auto" ? utcNight() : mode === "night";

  useEffect(() => {
    document.documentElement.dataset.theme = night ? "night" : "day";
  }, [night]);

  const blip = useMemo(() => {
    let ctx: AudioContext | null = null;
    return () => {
      if (!sound) return;
      const AudioCtx = window.AudioContext;
      if (!AudioCtx) return;
      ctx = ctx ?? new AudioCtx();
      void ctx.resume();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = 660;
      gain.gain.value = 0.03;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.12);
      osc.stop(ctx.currentTime + 0.13);
    };
  }, [sound]);

  const thock = useMemo(() => {
    let ctx: AudioContext | null = null;
    return () => {
      if (!sound) return;
      const AudioCtx = window.AudioContext;
      if (!AudioCtx) return;
      ctx = ctx ?? new AudioCtx();
      void ctx.resume();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.value = 148;
      gain.gain.value = 0.05;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.07);
      osc.stop(ctx.currentTime + 0.08);
    };
  }, [sound]);

  void tick;

  return (
    <AtmosphereContext.Provider value={{ mode, night, sound, setMode, setSound, blip, thock }}>
      <div className={night ? "theme-night" : "theme-day"}>{children}</div>
    </AtmosphereContext.Provider>
  );
}
