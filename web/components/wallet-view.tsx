"use client";

import Link from "next/link";
import { EchoSearch } from "@/components/echo-search";
import { BrokerPortrait } from "@/components/broker-portrait";
import { brokerOf } from "@/lib/broker";
import { TradeTable } from "@/components/trade-table";
import { useLive } from "@/components/live-provider";
import { rankOf } from "@/lib/rank";
import { entriesFor, findEcho, shortAddress } from "@/lib/present";

function dollars(label: string): number | null {
  const value = Number(label.replace(/[^0-9.]/g, ""));
  return Number.isFinite(value) ? value : null;
}

export function WalletView({ wallet }: { wallet: string }) {
  const { book } = useLive();
  const echo = findEcho(book, wallet);
  if (!echo) {
    return (
      <div className="stack">
        <header className="page-head">
          <p className="eyebrow">Not in the book</p>
          <h1>No Mimiq for this wallet yet.</h1>
          <p className="hero-copy">
            {shortAddress(wallet)} has no Mimiq here. A Mimiq is minted once, for a wallet that holds at least $50 of $MIMQ, and never again for that wallet.
          </p>
        </header>
        <EchoSearch initial={wallet} />
        <Link className="text-link" href="/docs">Read how a wallet gets a Mimiq</Link>
      </div>
    );
  }
  const rank = rankOf(echo);
  const broker = brokerOf(echo.holder);
  const held = dollars(echo.echoValueUsd);
  const span = held === null ? 0 : Math.max(0, Math.min(100, (held / 50) * 100));
  const rows = entriesFor(book, wallet);
  return (
    <div className="stack">
      <header className="wallet-head">
        <div className={echo.alive ? "member wallet-card" : "member wallet-card is-fallen"} style={{ ["--tier" as string]: echo.alive ? rank.color : "#ff5d73" }}>
          <div className="member-top">
            <span>{broker.callSign}</span>
            <span style={{ color: echo.alive ? rank.color : "#ff5d73" }}>{rank.name}</span>
          </div>
          <div className="member-mark">
            <BrokerPortrait address={echo.holder} tier={echo.alive ? rank.color : "#ff5d73"} retired={!echo.alive} size={188} priority />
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
            <div><dt>HYPE balance</dt><dd>{echo.hypeBalance}</dd></div>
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
            <p>Price alone never stops a Mimiq. It stops only after a sale or transfer leaves under $10 of $MIMQ.</p>
          </div>
        </div>
      </header>
      <section className="panel-block">
        <header className="block-head">
          <h2>Positions</h2>
          <span>{echo.positions.length}</span>
        </header>
        {echo.positions.length === 0 ? (
          <p className="empty-block">{echo.alive ? "This Mimiq holds no coins yet." : "A stopped Mimiq’s coins are sold before its HYPE is shared out."}</p>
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
                    <td className="num mono">{position.amount}</td>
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
