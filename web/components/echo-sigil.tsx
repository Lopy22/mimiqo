"use client";

import dynamic from "next/dynamic";
import type { EchoProfile } from "@/lib/present";

const RelicScene = dynamic(() => import("@/components/relic-scene"), { ssr: false });

type SigilEcho = Pick<EchoProfile, "holder" | "alive"> & Partial<Pick<EchoProfile, "dayPnlHype" | "tradeCount" | "hypeBalance" | "spawnedAt">>;

export function EchoSigil({ echo, hot = false, rays = false, className = "" }: { echo: SigilEcho; hot?: boolean; rays?: boolean; className?: string }) {
  return (
    <span className={`block h-full w-full ${className}`}>
      <RelicScene echo={echo} hot={hot} rays={rays} />
    </span>
  );
}
