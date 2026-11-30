import type { Metadata } from "next";
import Link from "next/link";
import { DecisionList } from "@/components/decision-list";
import { EchoMark } from "@/components/echo-mark";
import { EchoSearch } from "@/components/echo-search";
import { Meter } from "@/components/meter";
import { hypeFill, traitsFromAddress } from "@/lib/avatar";
import { entriesFor, findEcho, getBook } from "@/lib/book";
import { isAddress, shortAddress } from "@/lib/present";

export const metadata: Metadata = { title: "Echo" };

export default async function EchoPage({ params }: { params: Promise<{ wallet: string }> }) {
  const { wallet } = await params;
  const book = getBook();

  if (!isAddress(wallet)) {
    return (
      <div className="space-y-6">
        <h1 className="font-heading text-5xl leading-none">That address does not look right.</h1>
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
        <h1 className="font-heading text-5xl leading-none text-balance">No Echo for this wallet yet.</h1>
        <p className="max-w-xl text-sm leading-6 text-muted-foreground">
          {shortAddress(wallet)} has no Echo in this book. An Echo is minted once, for a wallet that holds at least $50 of
          $ECHO, and never again for that same wallet.
        </p>
        <div className="glass max-w-xs overflow-hidden rounded-2xl">
          <EchoMark address={wallet} />
        </div>
        <EchoSearch initial={wallet} />
        <Link href="/docs" className="inline-block text-sm text-[#d6ff4a] underline-offset-4 hover:underline">
          Read how a wallet gets an Echo
        </Link>
      </div>
    );
  }

  const traits = traitsFromAddress(echo.holder);

  return (
    <div className="space-y-8">
      <section className="grid gap-4 lg:grid-cols-[minmax(0,280px)_1fr]">
        <div className="echo-card glass hud-corners overflow-hidden">
          <EchoMark address={echo.holder} alive={echo.alive} />
          <div className="space-y-1 p-4">
            <p className="text-[11px] tracking-[0.2em] text-muted-foreground uppercase">{traits ? `${traits.signal} · ${traits.tide}` : "Echo"}</p>
            <p className="font-mono text-xs break-all text-muted-foreground">{echo.holder}</p>
          </div>
        </div>
        <div className="glass hud-corners space-y-5 p-5 sm:p-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className={echo.alive ? "rank-badge rank-badge-live" : "rank-badge rank-badge-dead"}>{echo.alive ? "Alive" : "Dead"}</span>
            <span className="text-sm text-muted-foreground">{echo.name}</span>
          </div>
          <h1 className="font-heading text-5xl leading-[0.9] text-balance sm:text-6xl">
            {echo.alive ? "This Echo is still copying." : "This Echo has died."}
          </h1>
          <p className="max-w-2xl text-base leading-7 text-muted-foreground">{echo.summary}</p>
          <Meter label="Signal" value={echo.alive ? 1 : 0.08} caption={echo.alive ? "Copying trades" : "Signal lost"} tone={echo.alive ? "lime" : "danger"} />
          <Meter label="HYPE in the wallet" value={hypeFill(echo.hypeBalance)} caption={echo.hypeBalance} tone="cyan" />
        </div>
      </section>

      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {[
          ["Holder", echo.holder],
          ["Echo wallet", echo.echoWallet],
          ["$ECHO held", echo.echoValueUsd],
          ["Today's trading profit", echo.dayPnlHype],
          ["Trades today", String(echo.tradeCount)],
          ["Mark", traits ? `${traits.glyph} · ${traits.bearing}°` : "—"],
        ].map(([label, value]) => (
          <div key={label} className="glass px-4 py-3">
            <dt className="text-[11px] tracking-[0.16em] text-muted-foreground uppercase">{label}</dt>
            <dd className="mt-1 font-mono text-sm break-all">{value}</dd>
          </div>
        ))}
      </dl>

      <section className="space-y-3">
        <h2 className="font-heading text-4xl leading-none">Inventory</h2>
        {echo.positions.length === 0 ? (
          <p className="glass px-4 py-6 text-sm text-muted-foreground">
            This Echo holds no coins. A dead Echo&apos;s coins are sold before its HYPE is shared out.
          </p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {echo.positions.map((position) => (
              <li key={position.symbol} className="glass flex items-center justify-between gap-4 px-4 py-4">
                <span className="font-heading text-3xl leading-none">{position.symbol}</span>
                <span className="text-right text-sm text-muted-foreground">
                  {position.amount}
                  <span className="mt-1 block text-foreground">{position.valueHype}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="font-heading text-4xl leading-none">Every decision</h2>
        <p className="text-sm text-muted-foreground">Each line is the reason the engine copied, skipped, or stopped.</p>
        {entries.length === 0 ? (
          <p className="glass px-4 py-6 text-sm text-muted-foreground">No decisions recorded for this Echo yet.</p>
        ) : (
          <DecisionList entries={[...entries].reverse()} linked={false} />
        )}
      </section>
    </div>
  );
}
