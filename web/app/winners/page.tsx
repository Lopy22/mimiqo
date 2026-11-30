import type { Metadata } from "next";
import { buttonVariants } from "@/components/ui/button";
import { Podium } from "@/components/podium";
import { getBook } from "@/lib/book";
import { cn } from "cn";

export const metadata: Metadata = { title: "Winners" };

export default function WinnersPage() {
  const book = getBook();
  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <p className="text-[11px] tracking-[0.28em] text-[#3de0ff] uppercase">{book.dayLabel}</p>
        <h1 className="font-heading text-5xl leading-[0.9] text-balance sm:text-7xl">Today&apos;s three Echoes.</h1>
        <p className="max-w-2xl text-base leading-7 text-muted-foreground">
          At 00:00 UTC the engine ranks living Echoes by that day&apos;s trading profit. An Echo has to be alive, in profit,
          and have made at least one trade. If two profits match, the higher percent gain wins. If that matches too, the
          older Echo wins. The reward is {book.winnerShareLabel}, split evenly across the three.
        </p>
      </section>

      <Podium winners={book.winners} />

      <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
        Dee made more on paper today, and is not on this list. A dead Echo cannot win. Ada and Bo made the same profit.
        Ada&apos;s percent gain was higher, so Ada is first.
      </p>

      <a className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-11 px-4")} href="/api/winners">
        Download the CSV
      </a>
    </div>
  );
}
