"use client";

import Link from "next/link";
import { useLive } from "@/components/live-provider";
import { callSign } from "@/lib/broker";
import { shortAddress } from "@/lib/present";

export function HoldingsBoard() {
  const { book, sample } = useLive();
  const symbol = book.nativeSymbol ?? "ETH";
  const living = book.echoes.filter((echo) => echo.alive);

  return (
    <section className="panel-block">
      <header className="block-head">
        <h2>Living Mimiq holdings</h2>
        <span>{living.length} on duty</span>
      </header>
      {living.length === 0 ? (
        <div className="empty-live">
          <p>No Mimiqs activated yet — hold $50 of $MIMQ and activate the first Mimiq on /me.</p>
          <Link className="btn btn-primary" href="/me#activate">Activate the first Mimiq</Link>
        </div>
      ) : (
        <div className="table-scroll">
          <table className="tape holdings">
            <thead>
              <tr>
                <th>Mimiq</th>
                <th className="num">{symbol} balance</th>
                <th>Open holdings</th>
                <th className="num">Portfolio</th>
                <th className="num">Trading PnL</th>
                <th className="num">Fees / recycled</th>
              </tr>
            </thead>
            <tbody>
              {living.map((echo) => (
                <tr key={echo.tokenId ?? echo.holder}>
                  <td data-label="Mimiq">
                    <Link href={`/mimiq/${echo.holder}`}>{callSign(echo.holder)}</Link>
                    <span className="sub">{shortAddress(echo.holder)}</span>
                    {!sample && book.explorerUrl ? (
                      <a className="sub" href={`${book.explorerUrl}/address/${echo.echoWallet}`} target="_blank" rel="noreferrer">
                        Wallet {shortAddress(echo.echoWallet)}
                      </a>
                    ) : null}
                  </td>
                  <td className="num mono" data-label={`${symbol} balance`}>{echo.nativeBalance ?? echo.hypeBalance}</td>
                  <td data-label="Open holdings">
                    {echo.positions.length === 0
                      ? `All ${symbol}`
                      : echo.positions.map((position) => `${position.symbol} ${position.amount} · ${position.valueHype}`).join(" · ")}
                  </td>
                  <td className="num mono" data-label="Portfolio">{echo.portfolioValue ?? echo.hypeBalance}</td>
                  <td className="num mono" data-label="Trading PnL">{echo.dayPnlHype}</td>
                  <td className="num mono" data-label="Fees / recycled">{echo.pendingFees ?? `0.0000 ${symbol}`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
