"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/", label: "Tape" },
  { href: "/me", label: "My Mimiq" },
  { href: "/winners", label: "Winners" },
  { href: "/docs", label: "Rules" },
];

export function SiteHeader() {
  const path = usePathname();
  return (
    <header className="topbar">
      <div className="topbar-inner">
        <Link href="/" className="brand">
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden>
            <rect x="0.75" y="0.75" width="14.5" height="14.5" rx="1" fill="none" stroke="#2ee6c7" />
            <path d="M8 12 A4 4 0 0 1 12 8" fill="none" stroke="#2ee6c7" strokeWidth="1.4" />
            <rect x="7.2" y="7.2" width="1.6" height="1.6" fill="#2ee6c7" />
          </svg>
          <span>MIMIQO</span>
        </Link>
        <nav aria-label="Main">
          {links.map((link) => {
            const active = link.href === "/" ? path === "/" : path.startsWith(link.href);
            return (
              <Link key={link.href} href={link.href} aria-current={active ? "page" : undefined} className={active ? "nav on" : "nav"}>
                {link.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
