"use client";

import { useEffect, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { useAtmosphere } from "@/components/atmosphere";
import { useLive } from "@/components/live-provider";

export function Comms() {
  const { events, book } = useLive();
  const { blip } = useAtmosphere();
  const reduce = useReducedMotion();
  const latest = events[0];
  const earlier = events[1];
  const [chatter, setChatter] = useState(0);

  useEffect(() => {
    if (reduce) return;
    blip();
  }, [latest?.reason, reduce, blip]);

  useEffect(() => {
    const timer = window.setInterval(() => setChatter((value) => value + 1), 4000);
    return () => window.clearInterval(timer);
  }, []);

  const spoken = events.length ? events[chatter % events.length] : undefined;
  const lead = spoken ?? latest;
  const name = lead?.name ?? book.echoes[0]?.name ?? "Mimiq";
  const line = lead?.reason ?? "Waiting for the first word from a Mimiq.";
  const prior = earlier && earlier !== lead ? earlier : events.find((item) => item !== lead);

  return (
    <div className="panel px-4 py-3">
      <p className="font-mono text-[10px] tracking-[0.18em] text-[#8aa39c] uppercase">Return delay</p>
      <p className="mt-2 font-mono text-sm leading-6 text-[#d7fff6]">
        <span className="text-[#f0b429]">{name}</span>
        <span className="text-[#8aa39c]"> · </span>
        {line}
      </p>
      {prior ? (
        <p className="mt-1 font-mono text-sm leading-6 text-[#8aa39c]">
          <span className="text-[#d7fff6]">{prior.name}</span>
          <span> · </span>
          {prior.reason}
        </p>
      ) : null}
    </div>
  );
}
