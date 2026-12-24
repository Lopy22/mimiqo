import { Desk } from "@/components/desk";
import { Hero } from "@/components/hero";
import { getBook } from "@/lib/book";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const book = getBook();
  const echo = book.echoes.find((item) => item.alive) ?? book.echoes[0] ?? null;
  return (
    <>
      <Hero echo={echo} chainName={book.chainName} chainId={book.chainId} nativeSymbol={book.nativeSymbol ?? "ETH"} />
      <Desk />
    </>
  );
}
