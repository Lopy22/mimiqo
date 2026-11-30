import { DecisionList } from "@/components/decision-list";
import { getBook } from "@/lib/book";

export default function HomePage() {
  const book = getBook();
  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <p className="text-xs tracking-[0.2em] text-primary uppercase">Live decisions</p>
        <h1 className="font-heading max-w-2xl text-4xl leading-tight text-balance sm:text-5xl">
          A wallet holds $ECHO. An Echo grows beside it and copies the trades.
        </h1>
        <p className="max-w-2xl text-base leading-7 text-muted-foreground">
          One Echo per wallet, ever. It cannot be transferred. It buys with 20% of its own HYPE, skips coins that look
          dangerous, and dies only if its holder sells or sends $ECHO down under $10. A price drop by itself never kills it.
        </p>
        <p className="rounded-xl border border-primary/30 bg-primary/10 px-4 py-3 text-sm leading-6 text-foreground">
          {book.mode === "sample"
            ? "This is a sample day, written in the same sentences the engine uses. It is not a live testnet feed. After a testnet deploy, the engine can replace it with data/live.json."
            : "These lines were written by the engine from the testnet."}
          {" "}Chain {book.chainId}, {book.chainName}.
        </p>
      </section>
      <DecisionList entries={[...book.entries].reverse()} />
    </div>
  );
}
