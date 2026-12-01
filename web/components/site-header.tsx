"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/", label: "Feed" },
  { href: "/me", label: "My Echo" },
  { href: "/winners", label: "Winners" },
  { href: "/docs", label: "How it works" },
];

export function SiteHeader() {
  const path = usePathname();
  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-[#05070bcc] backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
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
        <div className="flex min-w-0 flex-1 items-center justify-end gap-2 sm:flex-none">
          <p className="hidden rounded-full border border-[#3de0ff]/30 bg-[#3de0ff]/10 px-3 py-1 text-[11px] tracking-[0.16em] text-[#b8f6ff] uppercase sm:block">
            Testnet 99801
          </p>
          <nav aria-label="Main" className="flex max-w-[62vw] items-center gap-1 overflow-x-auto sm:max-w-none">
            {links.map((link) => {
              const active = link.href === "/" ? path === "/" : path.startsWith(link.href);
              return (
                <Link key={link.href} href={link.href} aria-current={active ? "page" : undefined} className={active ? "nav-pill nav-pill-on" : "nav-pill"}>
                  {link.label}
                </Link>
              );
            })}
          </nav>
        </div>
      </div>
    </header>
  );
}
