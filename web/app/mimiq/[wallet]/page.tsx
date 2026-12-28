import type { Metadata } from "next";
import { EchoSearch } from "@/components/echo-search";
import { WalletView } from "@/components/wallet-view";
import { getBook } from "@/lib/book";
import { brokerOf, callSign } from "@/lib/broker";
import { findEcho, isAddress } from "@/lib/present";

export async function generateMetadata({ params }: { params: Promise<{ wallet: string }> }): Promise<Metadata> {
  const { wallet } = await params;
  if (!isAddress(wallet)) return { title: "Mimiq" };
  const book = await getBook();
  const echo = findEcho(book, wallet);
  const id = callSign(wallet);
  const status = echo ? (echo.alive ? "Alive" : "Dead") : "Mimiq";
  const title = `${id} · ${status}`;
  const broker = echo ? brokerOf(echo.tokenId ?? echo.holder) : null;
  const description = echo
    ? `${id} is ${status.toLowerCase()} on Mimiqo. ${broker ? `${broker.material} ${broker.archetype}. ` : ""}${echo.tradeCount} trade${echo.tradeCount === 1 ? "" : "s"}. ${echo.alive ? echo.percentLabel : "Swept to survivors"}.`
    : "A soulbound copy-trading Mimiq on Mimiqo.";
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

export default async function MimiqPage({
  params,
  searchParams,
}: {
  params: Promise<{ wallet: string }>;
  searchParams: Promise<{ life?: string }>;
}) {
  const { wallet } = await params;
  const { life } = await searchParams;
  if (!isAddress(wallet)) {
    return (
      <div className="stack">
        <header className="page-head">
          <p className="eyebrow">Address</p>
          <h1>That address does not look right.</h1>
          <p className="hero-copy">A wallet address starts with 0x and then has 40 letters or numbers.</p>
        </header>
        <EchoSearch initial={wallet} />
      </div>
    );
  }
  return <WalletView wallet={wallet} life={life} />;
}
