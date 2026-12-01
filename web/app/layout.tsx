import type { Metadata } from "next";
import { IBM_Plex_Mono, Space_Grotesk } from "next/font/google";
import { LiveProvider } from "@/components/live-provider";
import { SiteHeader } from "@/components/site-header";
import { getBook } from "@/lib/book";
import "./globals.css";

const grotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-grotesk",
  weight: ["400", "500", "600"],
  display: "swap",
  preload: true,
});

const mono = IBM_Plex_Mono({
  subsets: ["latin"],
  variable: "--font-plex",
  weight: ["400", "500"],
  display: "swap",
  preload: true,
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
      <body>
        <LiveProvider book={book}>
          <SiteHeader />
          <main>{children}</main>
          <footer className="site-foot">
            <p>Mimiqo · mimiqo.xyz · Elysium testnet, chain 99801. Nothing on this site sends a mainnet transaction.</p>
            <p>The owner and the operator can emergency-withdraw fees. That power is real, and every use is logged.</p>
          </footer>
        </LiveProvider>
      </body>
    </html>
  );
}
