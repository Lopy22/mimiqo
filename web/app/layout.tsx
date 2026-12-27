import type { Metadata } from "next";
import { IBM_Plex_Mono, Space_Grotesk } from "next/font/google";
import { LiveProvider } from "@/components/live-provider";
import { SiteHeader } from "@/components/site-header";
import { getBook } from "@/lib/book";
import Link from "next/link";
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

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  metadataBase: new URL("https://mimiqo.xyz"),
  title: {
    default: "Mimiqo",
    template: "%s · Mimiqo",
  },
  description: "A soulbound copy-trading Mimiq for wallets that hold $MIMIQ.",
  openGraph: {
    title: "Mimiqo",
    description: "A soulbound copy-trading Mimiq for wallets that hold $MIMIQ.",
    url: "https://mimiqo.xyz",
    siteName: "Mimiqo",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    site: "@Mimiqo_xyz",
    creator: "@Mimiqo_xyz",
    title: "Mimiqo",
    description: "A soulbound copy-trading Mimiq for wallets that hold $MIMIQ.",
  },
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const book = await getBook();
  return (
    <html lang="en" className={`${grotesk.variable} ${mono.variable}`}>
      <body>
        <LiveProvider book={book}>
          <SiteHeader />
          <main>{children}</main>
          <footer className="site-foot">
            <p>Mimiqo · mimiqo.xyz · {book.chainName}, chain {book.chainId}. Nothing on this site sends a mainnet transaction unless a mainnet profile is explicitly enabled.</p>
            <p>
              <Link href="/docs">Risk & Rules</Link>
              {" · "}
              <a href="https://x.com/Mimiqo_xyz" target="_blank" rel="noopener noreferrer">@Mimiqo_xyz</a>
            </p>
          </footer>
        </LiveProvider>
      </body>
    </html>
  );
}
