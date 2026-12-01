"use client";

import { buttonVariants } from "@/components/ui/button";
import { Podium } from "@/components/podium";
import { useLive } from "@/components/live-provider";
import { cn } from "cn";

export function WinnersStage() {
  const { book, sample } = useLive();
  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <p className="font-mono text-[11px] tracking-[0.22em] text-[#f0b429] uppercase">{book.dayLabel}</p>
        <h1 className="text-5xl leading-[0.95] font-medium tracking-tight text-balance sm:text-6xl">The three returns that paid.</h1>
        <p className="max-w-2xl text-base leading-7 text-muted-foreground">
          At 00:00 UTC the engine ranks living Mimiqs by that day&apos;s trading profit. A Mimiq has to be alive, in profit,
          and have made at least one trade. If two profits match, the higher percent gain wins. If that matches too, the
          older Mimiq wins. The reward is {book.winnerShareLabel}, split evenly across the three.
          {sample ? " This podium is the sample day until the engine is reachable." : " This podium is from the engine."}
        </p>
      </section>
      <Podium winners={book.winners} />
      <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
        A dead Mimiq cannot win. If two Mimiqs make the same profit, the higher percent gain ranks first, then the older Mimiq.
      </p>
      <a className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-11 px-4")} href="/api/winners">
        Download the CSV
      </a>
    </div>
  );
}
