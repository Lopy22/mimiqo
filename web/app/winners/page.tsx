import type { Metadata } from "next";
import { buttonVariants } from "@/components/ui/button";
import { getBook } from "@/lib/book";
import { cn } from "cn";

export const metadata: Metadata = { title: "Winners" };

export default function WinnersPage() {
  const book = getBook();
  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <p className="text-xs tracking-[0.2em] text-primary uppercase">{book.dayLabel}</p>
        <h1 className="font-heading text-4xl text-balance sm:text-5xl">Today's three Echoes.</h1>
        <p className="max-w-2xl text-base leading-7 text-muted-foreground">
          At 00:00 UTC the engine ranks living Echoes by that day's trading profit. An Echo has to be alive, in profit,
          and have made at least one trade. If two profits match, the higher percent gain wins. If that matches too, the
          older Echo wins. The reward is {book.winnerShareLabel}, split evenly across the three.
        </p>
      </section>

      {book.winners.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border px-4 py-8 text-sm text-muted-foreground">
          No Echo finished the day alive, in profit, and with a trade. There is nothing to pay.
        </p>
      ) : (
        <ol className="space-y-3">
          {book.winners.map((winner) => (
            <li key={winner.holder} className="grid gap-3 rounded-xl border border-border bg-card p-4 sm:grid-cols-[auto_1fr_auto] sm:items-center">
              <span className="font-heading text-3xl text-primary">{winner.rank}</span>
              <div>
                <a className="text-lg text-foreground underline-offset-4 hover:underline" href={`/echo/${winner.holder}`}>
                  {winner.name}
                </a>
                <p className="font-mono text-xs break-all text-muted-foreground">{winner.holder}</p>
              </div>
              <p className="text-sm text-foreground sm:text-right">
                {winner.dayPnlHype}
                <span className="mt-1 block text-muted-foreground">
                  {winner.percentLabel} · {winner.tradeCount} {winner.tradeCount === 1 ? "trade" : "trades"}
                </span>
              </p>
            </li>
          ))}
        </ol>
      )}

      <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
        Dee made more on paper today, and is not on this list. A dead Echo cannot win. Ada and Bo made the same profit.
        Ada's percent gain was higher, so Ada is first.
      </p>

      <a className={cn(buttonVariants({ variant: "outline", size: "lg" }))} href="/api/winners">
        Download the CSV
      </a>
    </div>
  );
}
