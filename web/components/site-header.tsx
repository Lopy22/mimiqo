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
  const { sound, setSound } = useAtmosphere();
  return (
    <header className="sticky top-0 z-40 border-b border-[rgba(62,224,195,0.14)] bg-[#071016]/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:px-6">
        <Link href="/" className="flex items-center gap-3">
          <span className="grid size-8 place-items-center rounded-full border border-[#3ee0c3]/50" aria-hidden>
            <span className="size-2 rounded-full bg-[#3ee0c3]" />
          </span>
          <span>
            <span className="block font-mono text-lg leading-none tracking-[0.18em]">ECHOES</span>
            <span className="font-mono text-[10px] tracking-[0.16em] text-[#8aa39c] uppercase">Testnet 99801</span>
          </span>
        </Link>
        <nav aria-label="Main" className="flex w-full items-center gap-1 overflow-x-auto sm:ml-auto sm:w-auto">
          {links.map((link) => {
            const active = link.href === "/" ? path === "/" : path.startsWith(link.href);
            return (
              <Link key={link.href} href={link.href} aria-current={active ? "page" : undefined} className={active ? "nav-pill nav-pill-on" : "nav-pill"}>
                {link.label}
              </Link>
            );
          })}
          <button type="button" className="nav-pill" onClick={() => setSound(!sound)} aria-pressed={sound}>
            {sound ? "Audio on" : "Audio off"}
          </button>
        </nav>
      </div>
    </header>
  );
}
