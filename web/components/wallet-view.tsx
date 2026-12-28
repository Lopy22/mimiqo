"use client";

import { useState } from "react";
import Link from "next/link";
import { EchoSearch } from "@/components/echo-search";
import { BrokerPortrait } from "@/components/broker-portrait";
import { brokerOf, callSign } from "@/lib/broker";
import { explorerAddress } from "@/lib/chain";
import { TradeTable } from "@/components/trade-table";
import { useLive } from "@/components/live-provider";
import { formatBagAmount } from "@/lib/amounts";
import { EthUsd } from "@/components/eth-usd";
import { MimiqBalance } from "@/components/mimiq-balance";
import { echoesFor, entriesFor, findEcho, markUrl, shortAddress } from "@/lib/present";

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
  const ethUsd = book.ethUsd ?? book.nativeUsd;
  const echo = pickLife(book, wallet, life);
  if (!echo) {
    return (
      <div className="stack">
        <header className="page-head">
          <p className="eyebrow">Not in the book</p>
          <h1>No Mimiq for this wallet yet.</h1>
          <p className="hero-copy">
            {shortAddress(wallet)} has no Mimiq here. Hold at least $50 of $MIMIQ, then open Activate and click Activate Mimiq. If that one dies, $50 and another activation mint a new Mimiq. The dead one stays dead.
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
  const pageUrl = `https://mimiqo.xyz/mimiq/${echo.holder}`;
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
            <span>{broker.persona}</span>
          </div>
          <p className={echo.alive ? "status-live" : "status-dead"}>{echo.alive ? "Alive" : "Dead"}</p>
          <WalletLinks
            owner={echo.holder}
            mimiqWallet={echo.echoWallet}
            explorer={book.explorerUrl}
          />
        </div>
        <div className="stack">
          <p className="eyebrow">Mimiq</p>
          <h1>{callSign(echo.holder)}</h1>
          <p className="hero-copy">{echo.summary}</p>
          <div className="share-row">
            <a
              className="btn btn-ghost"
              href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(`${callSign(echo.holder)} is ${echo.alive ? "alive" : "dead"} on Mimiqo.`)}&url=${encodeURIComponent(pageUrl)}`}
              target="_blank"
              rel="noreferrer"
            >
              Share on X
            </a>
            <CopyLink url={pageUrl} />
          </div>
          <dl className="kv">
            <div><dt>{symbol} balance</dt><dd><MimiqBalance echo={echo} symbol={symbol} ethUsd={ethUsd} /></dd></div>
            <div><dt>$MIMIQ held</dt><dd>{echo.echoValueUsd}</dd></div>
            <div><dt>Day PnL</dt><dd><EthUsd label={echo.dayPnlHype} ethUsd={ethUsd} /></dd></div>
            <div><dt>Trades</dt><dd>{echo.tradeCount}</dd></div>
            <div><dt>Gain</dt><dd>{echo.percentLabel}</dd></div>
          </dl>
          <div className="threshold">
            <div className="threshold-labels">
              <span>Death under $10</span>
              <span>Activate at $50</span>
            </div>
            <div className="threshold-track" aria-hidden>
              <i style={{ width: `${span}%` }} />
              <b className="death-tick" style={{ left: "20%" }} />
              <em className="death-label">$10</em>
              {held !== null ? <u className="here-tick" style={{ left: `${span}%` }} /> : null}
            </div>
            {held !== null ? <p className="you-are-here">You are here · {echo.echoValueUsd}</p> : null}
            <p>Death is under $10 of $MIMIQ. Activate at $50. A dead Mimiq stays dead. Price alone never kills a living Mimiq.</p>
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
                src={markUrl(item.tokenId ?? item.holder, !item.alive, 176)}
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
          <p className="empty-block">{echo.alive ? "This Mimiq holds no coins yet." : `A dead Mimiq’s coins are sold before its ${symbol} is shared out.`}</p>
        ) : (
          <div className="table-scroll">
            <table className="tape positions-table">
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
                    <td className="mono" data-label="Token">{position.symbol}</td>
                    <td className="num mono" data-label="Amount">{formatBagAmount(position).replace(` ${position.symbol}`, "")}</td>
                    <td className="num mono" data-label="Value"><EthUsd label={position.valueHype} ethUsd={ethUsd} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <TradeTable rows={rows} title="Copied trades" showUsd />
    </div>
  );
}

function CopyLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      className="btn btn-ghost"
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1400);
      }}
    >
      {copied ? "Copied" : "Copy link"}
    </button>
  );
}

function WalletLinks({ owner, mimiqWallet, explorer }: { owner: string; mimiqWallet: string; explorer: string }) {
  return (
    <div className="wallet-links">
      <WalletLine label="Owner" address={owner} explorer={explorer} />
      <WalletLine label="Mimiq wallet" address={mimiqWallet} explorer={explorer} />
    </div>
  );
}

function WalletLine({ label, address, explorer }: { label: string; address: string; explorer: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <p>
      <span>{label}</span>
      <a href={explorerAddress(address, explorer)} target="_blank" rel="noreferrer">{shortAddress(address)}</a>
      <button
        type="button"
        onClick={async () => {
          await navigator.clipboard.writeText(address);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1400);
        }}
      >
        {copied ? "Copied" : "Copy"}
      </button>
    </p>
  );
}
