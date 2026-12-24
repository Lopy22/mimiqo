"use client";

import Link from "next/link";
import { EchoSearch } from "@/components/echo-search";
import { BrokerPortrait } from "@/components/broker-portrait";
import { brokerOf, callSign } from "@/lib/broker";
import { TradeTable } from "@/components/trade-table";
import { useLive } from "@/components/live-provider";
import { formatBagAmount } from "@/lib/amounts";
import { echoesFor, entriesFor, findEcho, shortAddress } from "@/lib/present";

function dollars(label: string): number | null {
  const value = Number(label.replace(/[^0-9.]/g, ""));
  return Number.isFinite(value) ? value : null;
}

function pickLife(book: ReturnType<typeof useLive>["book"], wallet: string, life?: string) {
  const matches = echoesFor(book, wallet);
  if (life) {
    const needle = life.toLowerCase();
    const byId = matches.find((echo) => (echo.tokenId ?? echo.holder).toLowerCase() === needle);
    if (byId) return byId;
    if (needle === "dead") return matches.find((echo) => !echo.alive) ?? findEcho(book, wallet);
    if (needle === "alive") return matches.find((echo) => echo.alive) ?? findEcho(book, wallet);
  }
  return findEcho(book, wallet);
}

export function WalletView({ wallet, life }: { wallet: string; life?: string }) {
  const { book } = useLive();
  const symbol = book.nativeSymbol ?? "ETH";
  const echo = pickLife(book, wallet, life);
  if (!echo) {
    return (
      <div className="stack">
        <header className="page-head">
          <p className="eyebrow">Not in the book</p>
          <h1>No Mimiq for this wallet yet.</h1>
          <p className="hero-copy">
            {shortAddress(wallet)} has no Mimiq here. Hold at least $50 of $MIMQ, then open Activate and click Activate Mimiq. If that one dies, $50 and another activation mint a new Mimiq. The dead one stays dead.
          </p>
        </header>
        <EchoSearch initial={wallet} />
        <Link className="btn btn-primary" href="/me#activate">Activate Mimiq</Link>
        <Link className="text-link" href="/docs">Read how a wallet gets a Mimiq</Link>
      </div>
    );
  }
  const lives = echoesFor(book, echo.holder);
  const past = lives.filter((item) => item !== echo);
  const broker = brokerOf(echo.tokenId ?? echo.holder);
  const tone = echo.alive ? broker.materialColor : "#ff5d73";
  const held = dollars(echo.echoValueUsd);
  const span = held === null ? 0 : Math.max(0, Math.min(100, (held / 50) * 100));
  const rows = entriesFor(book, wallet);
  return (
    <div className="stack">
      <header className="wallet-head">
        <div className={echo.alive ? "member wallet-card" : "member wallet-card is-fallen"} style={{ ["--tier" as string]: tone }}>
          <div className="member-top">
            <span>{callSign(echo.holder)}</span>
            <span style={{ color: tone }}>{broker.material}</span>
          </div>
          <div className="member-mark">
            <BrokerPortrait address={echo.holder} seed={echo.tokenId} tier={tone} retired={!echo.alive} size={188} priority />
          </div>
          <div className="member-name">
            <strong>{broker.archetype}</strong>
            <span>{echo.name} · {shortAddress(echo.holder)}</span>
          </div>
          <p className="persona">{broker.persona}</p>
          <p className={echo.alive ? "status-live" : "status-dead"}>{echo.alive ? "On duty" : "Retired"}</p>
        </div>
        <div className="stack">
          <p className="eyebrow">Wallet status</p>
          <h1>{echo.name}</h1>
          <p className="hero-copy">{echo.summary}</p>
          <dl className="kv">
            <div><dt>{symbol} balance</dt><dd>{echo.hypeBalance}</dd></div>
            <div><dt>$MIMQ held</dt><dd>{echo.echoValueUsd}</dd></div>
            <div><dt>Day PnL</dt><dd>{echo.dayPnlHype}</dd></div>
            <div><dt>Trades</dt><dd>{echo.tradeCount}</dd></div>
            <div><dt>Gain</dt><dd>{echo.percentLabel}</dd></div>
            <div><dt>Mimiq wallet</dt><dd className="mono">{shortAddress(echo.echoWallet)}</dd></div>
          </dl>
          <div className="threshold">
            <div className="threshold-labels">
              <span>Death under $10</span>
              <span>Mint at $50</span>
            </div>
            <div className="threshold-track" aria-hidden>
              <i style={{ width: `${span}%` }} />
              <b style={{ left: "20%" }} />
            </div>
            <p>A dead Mimiq stays dead. Once this wallet holds $50 of $MIMQ again, it can activate a new one on mimiqo.xyz. Price alone never stops a living Mimiq.</p>
          </div>
        </div>
      </header>
      {past.length > 0 ? (
        <section className="panel-block">
          <header className="block-head">
            <h2>Past Mimiqs</h2>
            <span>Stay dead</span>
          </header>
          <div className="past-row">
            {past.map((item) => (
              <img
                key={item.tokenId ?? item.echoWallet}
                className="past-mark"
                alt=""
                width={88}
                height={101}
                decoding="async"
                loading="lazy"
                src={`/api/mimiq/${item.tokenId ?? item.holder}/mark.webp?retired=${item.alive ? 0 : 1}&w=176`}
              />
            ))}
          </div>
        </section>
      ) : null}
      <section className="panel-block">
        <header className="block-head">
          <h2>Positions</h2>
          <span>{echo.positions.length}</span>
        </header>
        {echo.positions.length === 0 ? (
          <p className="empty-block">{echo.alive ? "This Mimiq holds no coins yet." : `A stopped Mimiq’s coins are sold before its ${symbol} is shared out.`}</p>
        ) : (
          <div className="table-scroll">
            <table className="tape">
              <thead>
                <tr>
                  <th>Market</th>
                  <th className="num">Amount</th>
                  <th className="num">Value</th>
                </tr>
              </thead>
              <tbody>
                {echo.positions.map((position) => (
                  <tr key={position.symbol}>
                    <td className="mono">{position.symbol}</td>
                    <td className="num mono">{formatBagAmount(position)}</td>
                    <td className="num mono">{position.valueHype}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <TradeTable rows={rows} title="Copied trades" />
    </div>
  );
}
