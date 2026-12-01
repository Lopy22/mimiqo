import { Desk } from "@/components/desk";
import { Hero } from "@/components/hero";
import { getBook } from "@/lib/book";

export default function HomePage() {
  const book = getBook();
  const echo = book.echoes.find((item) => item.alive) ?? book.echoes[0];
  return (
    <>
      <Hero echo={echo} />
      <Desk />
    </>
  );
}
