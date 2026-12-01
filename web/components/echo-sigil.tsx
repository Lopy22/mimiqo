"use client";

import { GemView, type RelicEcho } from "@/components/relic-scene";

export function EchoSigil({
  echo,
  hot = false,
  rays = false,
  lite = false,
  className = "h-full w-full",
}: {
  echo: RelicEcho;
  hot?: boolean;
  rays?: boolean;
  lite?: boolean;
  className?: string;
}) {
  return <GemView echo={echo} hot={hot} rays={rays} lite={lite} className={className} />;
}
