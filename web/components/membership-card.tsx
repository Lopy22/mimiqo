import Link from "next/link";
import { BrokerPortrait } from "@/components/broker-portrait";
import { brokerOf, type Broker } from "@/lib/broker";
import { rankOf } from "@/lib/rank";
import { shortAddress, type EchoProfile } from "@/lib/present";

function Emblem({ kind }: { kind: Broker["emblem"] }) {
  return (
    <svg className="emblem" viewBox="0 0 16 16" aria-hidden>
      {kind === "scout" ? <path d="M8 2 L13 13 H3 Z" fill="none" stroke="currentColor" strokeWidth="1.4" /> : null}
      {kind === "analyst" ? <circle cx="8" cy="8" r="4.5" fill="none" stroke="currentColor" strokeWidth="1.4" /> : null}
      {kind === "whale" ? <path d="M8 2 L14 8 L8 14 L2 8 Z" fill="none" stroke="currentColor" strokeWidth="1.4" /> : null}
      {kind === "contrarian" ? <path d="M4 12 L12 4" fill="none" stroke="currentColor" strokeWidth="1.6" /> : null}
      {kind === "night" ? <path d="M10 3 A5 5 0 1 0 10 13 A3.5 3.5 0 1 1 10 3" fill="currentColor" /> : null}
    </svg>
  );
}

export function MembershipCard({ echo, featured = false }: { echo: EchoProfile; featured?: boolean }) {
  const rank = rankOf(echo);
  const broker = brokerOf(echo.holder);
  const tone = echo.alive ? rank.color : "#ff5d73";
  return (
    <Link
      href={`/mimiq/${echo.holder}`}
      className={featured ? "member featured" : echo.alive ? "member" : "member is-fallen"}
      style={{ ["--tier" as string]: tone }}
    >
      <div className="member-top">
        <span>{broker.callSign}</span>
        <span style={{ color: tone }}>{rank.name}</span>
      </div>
      <div className="member-mark">
        <BrokerPortrait address={echo.holder} tier={tone} retired={!echo.alive} size={featured ? 210 : 176} priority={featured} />
      </div>
      <div className="member-name">
        <strong><Emblem kind={broker.emblem} />{broker.archetype}</strong>
        <span>{echo.name} · {shortAddress(echo.holder)}</span>
      </div>
      <p className="persona">{broker.persona}</p>
      <div className="traits" aria-hidden>
        <span>Speed</span><i style={{ width: `${broker.speed}%` }} />
        <span>Nerve</span><i style={{ width: `${broker.nerve}%` }} />
        <span>Discipline</span><i style={{ width: `${broker.discipline}%` }} />
      </div>
      <dl className="member-stats">
        <div>
          <dt>Day PnL</dt>
          <dd>{echo.dayPnlHype}</dd>
        </div>
        <div>
          <dt>Balance</dt>
          <dd>{echo.hypeBalance}</dd>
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
      <p className={echo.alive ? "status-live" : "status-dead"}>{echo.alive ? "On duty" : "Retired"}</p>
    </Link>
  );
}
