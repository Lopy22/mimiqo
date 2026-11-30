import { DecisionList } from "@/components/decision-list";
import { EchoCard } from "@/components/echo-card";
import { GlowStat } from "@/components/glow-stat";
import { getBook } from "@/lib/book";

export default function HomePage() {
  const book = getBook();
  const living = book.echoes.filter((echo) => echo.alive).length;
  const copies = book.entries.filter((entry) => entry.kind === "copy_buy" || entry.kind === "copy_sell").length;
  const skips = book.entries.filter((entry) => entry.kind === "skip").length;

  return (
    <div className="space-y-10">
      <section className="glass hud-corners overflow-hidden px-5 py-6 sm:px-8 sm:py-8">
        <p className="text-[11px] tracking-[0.28em] text-[#3de0ff] uppercase">Live decisions</p>
        <h1 className="font-heading mt-2 max-w-3xl text-5xl leading-[0.9] text-balance sm:text-7xl">
          A wallet holds $ECHO. An Echo grows beside it and copies the trades.
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
          One Echo per wallet, ever. It cannot be transferred. It buys with 20% of its own HYPE, skips coins that look
          dangerous, and dies only if its holder sells or sends $ECHO down under $10. A price drop by itself never kills it.
        </p>
        <p className="mt-5 border border-[#d6ff4a]/30 bg-[#d6ff4a]/10 px-4 py-3 text-sm leading-6">
          {book.mode === "sample"
            ? "This is a sample day, written in the same sentences the engine uses. It is not a live testnet feed. After a testnet deploy, the engine can replace it with data/live.json."
            : "These lines were written by the engine from the testnet."}{" "}
          Chain {book.chainId}, {book.chainName}. {book.dayLabel}.
        </p>
      </section>

      <section className="grid gap-3 sm:grid-cols-3" aria-label="Day totals">
        <GlowStat value={living} label="Echoes still copying" hint="Alive on this sample day." />
        <GlowStat value={copies} label="Trades copied" hint="Buys and sales the engine matched." />
        <GlowStat value={skips} label="Trades skipped" hint="Each skip has a plain reason below." />
      </section>

      <section className="space-y-4">
        <div className="flex items-end justify-between gap-3">
          <h2 className="font-heading text-4xl leading-none">Roster</h2>
          <p className="text-xs tracking-[0.16em] text-muted-foreground uppercase">Character cards</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {book.echoes.map((echo) => (
            <EchoCard key={echo.holder} echo={echo} />
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-end justify-between gap-3">
          <h2 className="font-heading text-4xl leading-none">Combat log</h2>
          <p className="text-xs tracking-[0.16em] text-muted-foreground uppercase">Newest first</p>
        </div>
        <DecisionList entries={[...book.entries].reverse()} />
      </section>
    </div>
  );
}
