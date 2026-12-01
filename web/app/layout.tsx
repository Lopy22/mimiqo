import type { Metadata } from "next";
import { IBM_Plex_Mono, Space_Grotesk } from "next/font/google";
import { Atmosphere } from "@/components/atmosphere";
import { World } from "@/components/world";
import { HudBackground } from "@/components/hud-background";
import { LiveProvider } from "@/components/live-provider";
import { SiteHeader } from "@/components/site-header";
import { StatusTicker } from "@/components/status-ticker";
import { getBook } from "@/lib/book";
import "./globals.css";

const grotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-grotesk",
  weight: ["400", "500", "600", "700"],
});

const mono = IBM_Plex_Mono({
  subsets: ["latin"],
  variable: "--font-plex",
  weight: ["400", "500"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://mimiqo.xyz"),
  title: {
    default: "Mimiqo",
    template: "%s · Mimiqo",
  },
  description: "A soulbound copy-trading Mimiq for wallets that hold $MIMQ on Elysium testnet.",
  openGraph: {
    title: "Mimiqo",
    description: "A soulbound copy-trading Mimiq for wallets that hold $MIMQ on Elysium testnet.",
    url: "https://mimiqo.xyz",
    siteName: "Mimiqo",
    type: "website",
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const book = getBook();
  return (
    <html lang="en" className={`${grotesk.variable} ${mono.variable}`}>
      <body className="min-h-screen antialiased">
        <LiveProvider book={book}>
        <Atmosphere>
        <HudBackground />
        <World />
        <div className="sticky top-0 z-40" data-chrome="">
          <SiteHeader />
          <StatusTicker />
        </div>
        <div className="relative z-10">
          <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10">{children}</main>
          <footer className="mx-auto max-w-6xl px-4 pb-10 text-xs leading-5 text-muted-foreground sm:px-6">
            Mimiqo · mimiqo.xyz. Phase 1 runs on Elysium testnet (chain 99801) only. Nothing here sends a transaction to mainnet. The owner and
            the operator can emergency-withdraw fees. That power is real, and every use is logged.
          </footer>
        </div>
        </Atmosphere>
        </LiveProvider>
      </body>
    </html>
  );
}
