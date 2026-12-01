import Link from "next/link";
import { BrokerPortrait } from "@/components/broker-portrait";
import { brokerOf } from "@/lib/broker";
import { rankOf } from "@/lib/rank";
import { shortAddress, type EchoProfile } from "@/lib/present";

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
        <BrokerPortrait address={echo.holder} tier={tone} retired={!echo.alive} size={featured ? 210 : 176} />
      </div>
      <div className="member-name">
        <strong>{broker.archetype}</strong>
        <span>{echo.name} · {shortAddress(echo.holder)}</span>
      </div>
      <p className="persona">{broker.persona}</p>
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
