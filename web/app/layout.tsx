import type { Metadata } from "next";
import { Fraunces, Outfit } from "next/font/google";
import { SiteHeader } from "@/components/site-header";
import "./globals.css";

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-outfit",
});

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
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
    <html lang="en" className={`${outfit.variable} ${fraunces.variable}`}>
      <body className="min-h-screen antialiased">
        <SiteHeader />
        <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-12">{children}</main>
        <footer className="mx-auto max-w-5xl px-4 pb-10 text-xs leading-5 text-muted-foreground sm:px-6">
          Phase 1 runs on Elysium testnet (chain 99801) only. Nothing here sends a transaction to mainnet.
          The owner and the operator can emergency-withdraw fees. That power is real, and every use is logged.
        </footer>
      </body>
    </html>
  );
}
