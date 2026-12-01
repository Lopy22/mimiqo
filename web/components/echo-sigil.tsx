"use client";

import { GemView, type RelicEcho } from "@/components/relic-scene";

export function EchoSigil({
  echo,
  hot = false,
  rays = false,
  lite = false,
  metalOrbit = false,
  tight = false,
  className = "h-full w-full",
}: {
  echo: RelicEcho;
  hot?: boolean;
  rays?: boolean;
  lite?: boolean;
  metalOrbit?: boolean;
  tight?: boolean;
  className?: string;
}) {
  return <GemView echo={echo} hot={hot} rays={rays} lite={lite} metalOrbit={metalOrbit} tight={tight} className={className} />;
}
