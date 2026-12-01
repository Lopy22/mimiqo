"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAtmosphere } from "@/components/atmosphere";

const links = [
  { href: "/", label: "Feed" },
  { href: "/me", label: "My Echo" },
  { href: "/winners", label: "Winners" },
  { href: "/docs", label: "How it works" },
];

export function SiteHeader() {
  const path = usePathname();
  const { night, sound, setMode, setSound } = useAtmosphere();
  return (
    <header className="pointer-events-none sticky top-3 z-40 px-3">
      <div className="glass pointer-events-auto mx-auto flex max-w-6xl flex-col gap-2 rounded-3xl px-3 py-2 sm:flex-row sm:items-center sm:rounded-full sm:px-4">
        <Link href="/" className="flex items-center gap-3">
          <span className="relative grid size-9 place-items-center sm:size-11" aria-hidden>
            <span className="absolute size-9 rounded-full border border-[#d6ff4a]/50 sm:size-11" />
            <span className="absolute size-6 rounded-full border border-[#3de0ff]/70 sm:size-7" />
            <span className="size-2.5 rounded-full bg-[#d6ff4a] shadow-[0_0_16px_#d6ff4a]" />
          </span>
          <span>
            <span className="font-heading block text-2xl leading-none tracking-wide sm:text-3xl">ECHOES</span>
            <span className="text-[10px] tracking-[0.22em] text-muted-foreground uppercase sm:hidden">Testnet 99801</span>
            <span className="hidden text-[11px] tracking-[0.22em] text-muted-foreground uppercase sm:inline">$ECHO launcher</span>
          </span>
        </Link>
        <div className="flex items-center gap-2">
          <p className="hidden rounded-full border border-[#3de0ff]/30 bg-[#3de0ff]/10 px-3 py-1 text-[11px] tracking-[0.16em] text-[#b8f6ff] uppercase sm:block">
            99801
          </p>
          <div className="seg" role="group" aria-label="Day or night">
            <button type="button" aria-pressed={!night} onClick={() => setMode("day")}>Day</button>
            <button type="button" aria-pressed={night} onClick={() => setMode("night")}>Night</button>
          </div>
          <button type="button" className="nav-pill" onClick={() => setSound(!sound)} aria-pressed={sound}>
            {sound ? "Sound on" : "Sound off"}
          </button>
        </div>
        <nav aria-label="Main" className="flex w-full items-center gap-1 overflow-x-auto">
          {links.map((link) => {
            const active = link.href === "/" ? path === "/" : path.startsWith(link.href);
            return (
              <Link key={link.href} href={link.href} aria-current={active ? "page" : undefined} className={active ? "nav-pill nav-pill-on shrink-0" : "nav-pill shrink-0"}>
                {link.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
