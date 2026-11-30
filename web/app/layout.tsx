import type { Metadata } from "next";
import { Oswald, Rajdhani } from "next/font/google";
import { HudBackground } from "@/components/hud-background";
import { SiteHeader } from "@/components/site-header";
import "./globals.css";

const display = Oswald({
  subsets: ["latin"],
  variable: "--font-display",
  weight: ["500", "600", "700"],
});

const rajdhani = Rajdhani({
  subsets: ["latin"],
  variable: "--font-rajdhani",
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: {
    default: "Echoes",
    template: "%s · Echoes",
  },
  description: "A soulbound copy-trading Echo for wallets that hold $ECHO on Elysium testnet.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${display.variable} ${rajdhani.variable}`}>
      <body className="min-h-screen antialiased">
        <HudBackground />
        <div className="relative z-10">
          <SiteHeader />
          <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10">{children}</main>
          <footer className="mx-auto max-w-6xl px-4 pb-10 text-xs leading-5 text-muted-foreground sm:px-6">
            Phase 1 runs on Elysium testnet (chain 99801) only. Nothing here sends a transaction to mainnet. The owner and
            the operator can emergency-withdraw fees. That power is real, and every use is logged.
          </footer>
        </div>
      </body>
    </html>
  );
}
