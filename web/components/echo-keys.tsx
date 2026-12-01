"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAtmosphere } from "@/components/atmosphere";

const LETTERS = ["E", "C", "H", "O"] as const;

export function EchoKeys() {
  const router = useRouter();
  const { thock } = useAtmosphere();
  const [down, setDown] = useState<string | null>(null);

  function press(letter: string) {
    setDown(letter);
    thock();
    window.setTimeout(() => router.push("/me"), 220);
  }

  return (
    <div>
      <div className="flex flex-wrap gap-3" aria-label="Spawn your Echo">
        {LETTERS.map((letter) => (
          <button key={letter} type="button" className={down === letter ? "keycap is-down" : "keycap"} onClick={() => press(letter)}>
            {letter}
          </button>
        ))}
      </div>
      <p className="mt-4 font-mono text-[11px] tracking-[0.18em] text-muted-foreground uppercase">Press a key. Spawn your Echo.</p>
    </div>
  );
}
