import type { Metadata } from "next";
import Link from "next/link";
import { DecisionList } from "@/components/decision-list";
import { EchoSearch } from "@/components/echo-search";
import { Badge } from "@/components/ui/badge";
import { entriesFor, findEcho, getBook } from "@/lib/book";
import { isAddress, shortAddress } from "@/lib/present";

export const metadata: Metadata = { title: "Echo" };

export default async function EchoPage({ params }: { params: Promise<{ wallet: string }> }) {
  const { wallet } = await params;
  const book = getBook();

  if (!isAddress(wallet)) {
    return (
      <div className="space-y-6">
        <h1 className="font-heading text-4xl">That address does not look right.</h1>
        <p className="max-w-xl text-sm leading-6 text-muted-foreground" role="alert">
          An Elysium address starts with 0x and then has 40 letters or numbers. Check for a missing character and try again.
        </p>
        <EchoSearch initial={wallet} />
      </div>
    );
  }

  const echo = findEcho(book, wallet);
  const entries = entriesFor(book, wallet);

  if (!echo) {
    return (
      <div className="space-y-6">
        <h1 className="font-heading text-4xl text-balance">No Echo for this wallet yet.</h1>
        <p className="max-w-xl text-sm leading-6 text-muted-foreground">
          {shortAddress(wallet)} has no Echo in this book. An Echo is minted once, for a wallet that holds at least $50 of
          $ECHO, and never again for that same wallet.
        </p>
        <EchoSearch initial={wallet} />
        <Link href="/docs" className="text-sm text-primary underline-offset-4 hover:underline">
          Read how a wallet gets an Echo
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={echo.alive ? "default" : "destructive"}>{echo.alive ? "Alive" : "Dead"}</Badge>
          <span className="text-sm text-muted-foreground">{echo.name}</span>
        </div>
        <h1 className="font-heading text-4xl text-balance sm:text-5xl">{echo.alive ? "This Echo is still copying." : "This Echo has died."}</h1>
        <p className="max-w-2xl text-base leading-7 text-muted-foreground">{echo.summary}</p>
      </section>

      <dl className="grid gap-3 sm:grid-cols-2">
        {[
          ["Holder", echo.holder],
          ["Echo wallet", echo.echoWallet],
          ["$ECHO held", echo.echoValueUsd],
          ["HYPE in the Echo", echo.hypeBalance],
          ["Today's trading profit", echo.dayPnlHype],
          ["Trades today", String(echo.tradeCount)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl border border-border bg-card px-4 py-3">
            <dt className="text-xs tracking-wide text-muted-foreground uppercase">{label}</dt>
            <dd className="mt-1 font-mono text-sm break-all text-foreground">{value}</dd>
          </div>
        ))}
      </dl>

      <section className="space-y-3">
        <h2 className="font-heading text-2xl">Coins inside</h2>
        {echo.positions.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border px-4 py-6 text-sm text-muted-foreground">
            This Echo holds no coins. A dead Echo's coins are sold before its HYPE is shared out.
          </p>
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border">
            {echo.positions.map((position) => (
              <li key={position.symbol} className="flex items-center justify-between gap-4 bg-card px-4 py-3 text-sm">
                <span className="font-medium">{position.symbol}</span>
                <span className="text-muted-foreground">
                  {position.amount} · {position.valueHype}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="font-heading text-2xl">Every decision</h2>
        <p className="text-sm text-muted-foreground">Each line is the reason the engine copied, skipped, or stopped.</p>
        {entries.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border px-4 py-6 text-sm text-muted-foreground">
            No decisions recorded for this Echo yet.
          </p>
        ) : (
          <DecisionList entries={[...entries].reverse()} linked={false} />
        )}
      </section>
    </div>
  );
}
