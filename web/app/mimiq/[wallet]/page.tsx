import type { Metadata } from "next";
import { EchoSearch } from "@/components/echo-search";
import { WalletView } from "@/components/wallet-view";
import { isAddress } from "@/lib/present";

export async function generateMetadata({ params }: { params: Promise<{ wallet: string }> }): Promise<Metadata> {
  const { wallet } = await params;
  if (!isAddress(wallet)) return { title: "Mimiq" };
  return {
    title: "Mimiq",
    openGraph: { images: [`/api/mimiq/${wallet}/image.svg`] },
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
