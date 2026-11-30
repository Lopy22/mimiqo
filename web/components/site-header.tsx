import Link from "next/link";

const links = [
  { href: "/", label: "Feed" },
  { href: "/me", label: "My Echo" },
  { href: "/winners", label: "Winners" },
  { href: "/docs", label: "How it works" },
];

export function SiteHeader() {
  return (
    <header className="border-b border-border/80">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
        <Link href="/" className="flex items-center gap-3">
          <span className="relative grid size-10 place-items-center" aria-hidden>
            <span className="absolute size-10 rounded-full border border-primary/50" />
            <span className="absolute size-6 rounded-full border border-primary/80" />
            <span className="size-2 rounded-full bg-primary" />
          </span>
          <span>
            <span className="font-heading block text-xl leading-none tracking-tight text-foreground">Echoes</span>
            <span className="text-xs tracking-wide text-muted-foreground">$ECHO on Elysium testnet</span>
          </span>
        </Link>
        <nav aria-label="Main" className="flex flex-wrap gap-1">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-full px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
