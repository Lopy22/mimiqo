"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Sigil } from "@/components/sigil";
import { formatBagAmount, formatTradeAmount } from "@/lib/amounts";
import { EthUsd } from "@/components/eth-usd";
import { MimiqBalance } from "@/components/mimiq-balance";
import { sweptLabel } from "@/lib/arena";
import { callSign } from "@/lib/broker";
import { explorerAddress } from "@/lib/chain";
import { shortAddress, type Book, type EchoProfile, type Entry, type Kind } from "@/lib/present";

const ACTION: Record<Kind, string> = {
  copy_buy: "Buy",
  copy_sell: "Sell",
  skip: "Skip",
  spawn: "Activated",
  death: "Died",
  hold: "Hold",
  claim: "Payout",
};

function parseSigned(label: string | undefined): number {
  if (!label) return 0;
  const value = Number(label.replace(/[^0-9.-]/g, ""));
  return Number.isFinite(value) ? value : 0;
}

function isZeroNative(label: string | undefined): boolean {
  return parseSigned(label) === 0;
}

function clock(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toISOString().slice(11, 19);
}

export function MimiqDetail({
  book,
  echo,
  onClose,
}: {
  book: Book;
  echo: EchoProfile;
  onClose: () => void;
}) {
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);
  const symbol = book.nativeSymbol ?? "ETH";
  const ethUsd = book.ethUsd ?? book.nativeUsd;
  const seed = echo.tokenId ?? echo.holder;
  const balance = echo.nativeBalance ?? echo.hypeBalance;
  const successor = !echo.alive
    ? book.echoes.find((item) => item.alive && item.holder.toLowerCase() === echo.holder.toLowerCase())
    : undefined;
  const [showQuiet, setShowQuiet] = useState(false);
  const trades = useMemo(() => {
    const rows = book.entries
      .filter((entry) => entry.holder.toLowerCase() === echo.holder.toLowerCase())
      .filter((entry) => !successor || entry.at < successor.spawnedAt || entry.kind === "death");
    const visible = showQuiet ? rows : rows.filter((entry) => entry.kind !== "hold" && entry.kind !== "skip");
    return visible.slice(0, 8);
  }, [book.entries, echo.holder, showQuiet, successor]);
  const explorer = book.explorerUrl;

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  return (
    <div className="mimiq-drawer-root">
      <button className="mimiq-drawer-backdrop" type="button" aria-label="Close Mimiq details" onClick={onClose} />
      <aside className="mimiq-drawer" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <header className="mimiq-drawer-head">
          <div className="mimiq-drawer-title">
            <h2 id={titleId}>{callSign(echo.holder)}</h2>
            <span className={echo.alive ? "status-pill alive" : "status-pill dead"}>
              <i />
              {echo.alive ? "Alive" : "Dead"}
            </span>
          </div>
          <button ref={closeRef} className="mimiq-drawer-close" type="button" onClick={onClose} aria-label="Close">
            ×
          </button>
        </header>

        <div className="mimiq-drawer-hero">
          <span className={echo.alive ? "mimiq-face alive lg" : "mimiq-face dead lg"}>
            <Sigil address={echo.holder} seed={seed} salt={`drawer-${seed}`} retired={!echo.alive} size={132} depth />
            {echo.alive ? <i className="life-dot live" /> : <em className="dead-badge">Dead</em>}
          </span>
          <div className="share-row">
            <Link
              className="btn btn-ghost"
              href={`/mimiq/${echo.holder}?life=${encodeURIComponent(echo.tokenId ?? (echo.alive ? "alive" : "dead"))}`}
            >
              Open full page →
            </Link>
            <a
              className="btn btn-ghost"
              href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(`${callSign(echo.holder)} is ${echo.alive ? "alive" : "dead"} on Mimiqo.`)}&url=${encodeURIComponent(`https://mimiqo.xyz/mimiq/${echo.holder}`)}`}
              target="_blank"
              rel="noreferrer"
            >
              Share on X
            </a>
          </div>
        </div>

        <dl className="mimiq-drawer-stats">
          <div>
            <dt>PnL</dt>
            <dd className={pnlClass(echo)}><EthUsd label={signedNative(echo.dayPnlHype)} ethUsd={ethUsd} /></dd>
          </div>
          <div>
            <dt>Gain</dt>
            <dd className={pnlClass(echo)}>{signedPercent(echo.percentLabel)}</dd>
          </div>
          <div>
            <dt>{symbol}</dt>
            <dd>{echo.alive ? <MimiqBalance echo={echo} symbol={symbol} ethUsd={ethUsd} /> : isZeroNative(balance) ? "Swept" : <EthUsd label={balance} ethUsd={ethUsd} />}</dd>
          </div>
          <div>
            <dt>Trades</dt>
            <dd>{echo.tradeCount}</dd>
          </div>
        </dl>
        {!echo.alive ? (
          <p className="swept-callout">Fed to survivors · <EthUsd label={sweptLabel(book, echo)} ethUsd={ethUsd} inline /></p>
        ) : null}

        <section className="mimiq-drawer-block">
          <h3>Bags</h3>
          {echo.positions.length === 0 ? (
            <p className="mimiq-drawer-empty">{echo.alive ? `No open bags. This Mimiq is holding ${symbol}.` : "Bags were sold before this Mimiq died."}</p>
          ) : (
            <ul className="mimiq-bag-list">
              {echo.positions.map((position) => (
                <li key={position.symbol}>
                  <strong>{position.symbol}</strong>
                  <span>{formatBagAmount(position).replace(` ${position.symbol}`, "")}</span>
                  <em><EthUsd label={position.valueHype.replaceAll("HYPE", symbol)} ethUsd={ethUsd} /></em>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="mimiq-drawer-block">
          <div className="mimiq-drawer-block-head">
            <h3>Recent trades</h3>
            <label className="tape-toggle">
              <input type="checkbox" checked={showQuiet} onChange={(event) => setShowQuiet(event.target.checked)} />
              Show holds & skips
            </label>
          </div>
          {trades.length === 0 ? (
            <p className="mimiq-drawer-empty">{showQuiet ? "No trades yet." : "No buys, sells, or payouts yet."}</p>
          ) : (
            <ul className="mimiq-trade-list">
              {trades.map((entry) => (
                <TradeRow key={entry.id} entry={entry} symbol={symbol} />
              ))}
            </ul>
          )}
        </section>

        <section className="mimiq-drawer-block">
          <h3>Wallets</h3>
          <p>
            Holder{" "}
            <a href={explorerAddress(echo.holder, explorer)} target="_blank" rel="noreferrer">
              {shortAddress(echo.holder)}
            </a>
          </p>
          <p>
            Mimiq wallet{" "}
            {echo.echoWallet.startsWith("0x") ? (
              <a href={explorerAddress(echo.echoWallet, explorer)} target="_blank" rel="noreferrer">
                {shortAddress(echo.echoWallet)}
              </a>
            ) : (
              echo.echoWallet
            )}
          </p>
        </section>
      </aside>
    </div>
  );
}

function TradeRow({ entry, symbol }: { entry: Entry; symbol: string }) {
  return (
    <li>
      <span className="mono">{clock(entry.at)}</span>
      <span className={`pill pill-${entry.kind}`}>{ACTION[entry.kind]}</span>
      <span className="mono">{entry.tokenSymbol}</span>
      <span className="num mono">{formatTradeAmount(entry, symbol)}</span>
    </li>
  );
}

function signedNative(label: string): string {
  const value = parseSigned(label);
  const trimmed = label.trim();
  if (value > 0 && !trimmed.startsWith("+")) return `+${trimmed}`;
  return trimmed;
}

function signedPercent(label: string): string {
  const value = parseSigned(label);
  if (value > 0 && !label.trim().startsWith("+")) return `+${label.trim()}`;
  return label.trim() || "0%";
}

function pnlClass(echo: EchoProfile): string {
  const value = parseSigned(echo.dayPnlHype);
  if (!echo.alive && value !== 0) return "pnl-down";
  if (value > 0) return "pnl-up";
  if (value < 0) return "pnl-down";
  return "pnl-flat";
}
