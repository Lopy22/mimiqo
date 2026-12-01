"use client";

import { EchoCard } from "@/components/echo-card";
import { useLive } from "@/components/live-provider";

export function LiveRoster() {
  const { book } = useLive();
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {book.echoes.map((echo) => (
        <EchoCard key={echo.holder} echo={echo} />
      ))}
    </div>
  );
}
