"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/", label: "Tape" },
  { href: "/#how-it-works", label: "How it works" },
  { href: "/me", label: "Activate" },
  { href: "/winners", label: "Winners" },
  { href: "/docs", label: "Rules" },
];

export function SiteHeader() {
  const path = usePathname();
  return (
    <header className="topbar">
      <div className="topbar-inner">
        <Link href="/" className="brand">
          <svg className="brand-mark" width="22" height="26" viewBox="0 0 40 46" aria-hidden>
            <path
              d="M20 3C14 10 8 16 9 22C10 29 14 37 20 43C26 37 30 29 31 22C32 16 26 10 20 3Z"
              fill="#06241f"
              stroke="#2ee6c7"
              strokeWidth="1.8"
            />
            <path d="M12 20C16 17 24 17 28 20C24 23 16 23 12 20Z" fill="#2ee6c7" />
            <path d="M14 28L20 33L26 28" fill="none" stroke="#9ff7ea" strokeWidth="1.4" strokeLinecap="round" />
          </svg>
          <span>MIMIQO</span>
        </Link>
        <nav aria-label="Main">
          {links.map((link) => {
            const active = link.href === "/"
              ? path === "/"
              : link.href.startsWith("/#")
                ? false
                : path.startsWith(link.href);
            return (
              <Link key={link.href} href={link.href} aria-current={active ? "page" : undefined} className={active ? "nav on" : "nav"}>
                {link.label}
              </Link>
            );
          })}
        </nav>
        <a
          className="nav x-link"
          href="https://x.com/Mimiqo_xyz"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Mimiqo on X, @Mimiqo_xyz"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden>
            <path fill="currentColor" d="M18.244 2H21.5l-7.5 8.57L22.5 22h-6.59l-5.16-6.74L5.2 22H1.94l8.03-9.17L1.5 2h6.75l4.66 6.17L18.244 2Zm-1.16 18h1.8L7.01 3.94H5.08L17.084 20Z" />
          </svg>
          <span>@Mimiqo_xyz</span>
        </a>
      </div>
    </header>
  );
}
