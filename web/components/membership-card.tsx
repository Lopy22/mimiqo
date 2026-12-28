"use client";

import Link from "next/link";
import { BrokerPortrait } from "@/components/broker-portrait";
import { MimiqBalance } from "@/components/mimiq-balance";
import { useLive } from "@/components/live-provider";
import { brokerOf, callSign, type Broker } from "@/lib/broker";
import { markUrl, shortAddress, type EchoProfile } from "@/lib/present";

function Emblem({ kind }: { kind: Broker["emblem"] }) {
  return (
    <svg className="emblem" viewBox="0 0 16 16" aria-hidden>
      {kind === "herald" ? <path d="M3 2 H10 L8 6 H3 Z M3 2 V14" fill="none" stroke="currentColor" strokeWidth="1.4" /> : null}
      {kind === "oracle" ? <circle cx="8" cy="8" r="4.5" fill="none" stroke="currentColor" strokeWidth="1.4" /> : null}
      {kind === "strategos" ? <path d="M3 12 L8 3 L13 12" fill="none" stroke="currentColor" strokeWidth="1.4" /> : null}
      {kind === "leviathan" ? <path d="M8 2 L14 8 L8 14 L2 8 Z" fill="none" stroke="currentColor" strokeWidth="1.4" /> : null}
      {kind === "lethe" ? <path d="M10 3 A5 5 0 1 0 10 13 A3.5 3.5 0 1 1 10 3" fill="currentColor" /> : null}
    </svg>
  );
}

export function MembershipCard({ echo, featured = false }: { echo: EchoProfile; featured?: boolean }) {
  const live = useLive();
  const symbol = live.book.nativeSymbol ?? "ETH";
  const ethUsd = live.book.ethUsd ?? live.book.nativeUsd;
  const broker = brokerOf(echo.tokenId ?? echo.holder);
  const tone = echo.alive ? broker.materialColor : "#ff5d73";
  return (
    <Link
      href={`/mimiq/${echo.holder}`}
      className={featured ? "member featured" : echo.alive ? "member" : "member is-fallen"}
      style={{ ["--tier" as string]: tone }}
    >
      <div className="member-top">
        <span>{callSign(echo.holder)}</span>
        <span style={{ color: tone }}>{broker.material}</span>
      </div>
      <div className="member-mark">
        {featured ? (
          <BrokerPortrait address={echo.holder} seed={echo.tokenId} tier={tone} retired={!echo.alive} size={210} priority />
        ) : (
          <img
            className="mark-img"
            alt={`${callSign(echo.holder)}, ${broker.archetype}`}
            width={176}
            height={202}
            decoding="async"
            loading="lazy"
            src={markUrl(echo.tokenId ?? echo.holder, !echo.alive, 352)}
          />
        )}
      </div>
      <div className="member-name">
        <strong><Emblem kind={broker.emblem} />{broker.archetype}</strong>
        <span>Owner {shortAddress(echo.holder)}</span>
        <span>Mimiq wallet {shortAddress(echo.echoWallet)}</span>
      </div>
      <p className="persona">{broker.persona}</p>
      <div className="traits" aria-hidden>
        <span>Speed</span><i style={{ width: `${broker.speed}%` }} /><b>{broker.speed} / 100</b>
        <span>Nerve</span><i style={{ width: `${broker.nerve}%` }} /><b>{broker.nerve} / 100</b>
        <span>Discipline</span><i style={{ width: `${broker.discipline}%` }} /><b>{broker.discipline} / 100</b>
      </div>
      <dl className="member-stats">
        <div>
          <dt>Day PnL</dt>
          <dd>{echo.dayPnlHype}</dd>
        </div>
        <div>
          <dt>Balance</dt>
          <dd><MimiqBalance echo={echo} symbol={symbol} ethUsd={ethUsd} /></dd>
        </div>
        <div>
          <dt>Trades</dt>
          <dd>{echo.tradeCount}</dd>
        </div>
        <div>
          <dt>Gain</dt>
          <dd>{echo.percentLabel}</dd>
        </div>
      </dl>
      <p className={echo.alive ? "status-live" : "status-dead"}>{echo.alive ? "Alive" : "Dead"}</p>
    </Link>
  );
}
