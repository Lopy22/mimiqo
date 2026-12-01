import type { Metadata } from "next";
import { Fraunces, IBM_Plex_Mono, Outfit } from "next/font/google";
import { Atmosphere } from "@/components/atmosphere";
import { CursorSpotlight } from "@/components/cursor-spotlight";
import { HudBackground } from "@/components/hud-background";
import { LiveProvider } from "@/components/live-provider";
import { SiteHeader } from "@/components/site-header";
import { StatusTicker } from "@/components/status-ticker";
import { getBook } from "@/lib/book";
import "./globals.css";

const display = Fraunces({
  subsets: ["latin"],
  variable: "--font-display",
  weight: ["500", "700"],
});

const mono = IBM_Plex_Mono({
  subsets: ["latin"],
  variable: "--font-plex",
  weight: ["400", "500"],
});

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-outfit",
  weight: ["500", "700", "800"],
});

export const metadata: Metadata = {
  title: {
    default: "Echoes",
    template: "%s · Echoes",
  },
  description: "A soulbound copy-trading Echo for wallets that hold $ECHO on Elysium testnet.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const book = getBook();
  return (
    <html lang="en" className={`${display.variable} ${outfit.variable} ${mono.variable}`}>
      <body className="min-h-screen antialiased">
        <LiveProvider book={book}>
        <Atmosphere>
        <HudBackground />
        <CursorSpotlight />
        <div className="relative z-10">
          <SiteHeader />
          <StatusTicker />
          <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10">{children}</main>
          <footer className="mx-auto max-w-6xl px-4 pb-10 text-xs leading-5 text-muted-foreground sm:px-6">
            Phase 1 runs on Elysium testnet (chain 99801) only. Nothing here sends a transaction to mainnet. The owner and
            the operator can emergency-withdraw fees. That power is real, and every use is logged.
          </footer>
        </div>
        </Atmosphere>
        </LiveProvider>
      </body>
    </html>
  );
}
