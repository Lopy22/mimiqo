import Link from "next/link";
import { Mark } from "@/components/mark";
import { rankOf } from "@/lib/rank";
import { shortAddress, type EchoProfile } from "@/lib/present";

export function MembershipCard({ echo, featured = false }: { echo: EchoProfile; featured?: boolean }) {
  const rank = rankOf(echo);
  return (
    <Link
      href={`/mimiq/${echo.holder}`}
      className={featured ? "member featured" : echo.alive ? "member" : "member is-fallen"}
      style={{ ["--tier" as string]: echo.alive ? rank.color : "#ff5d73" }}
    >
      <div className="member-top">
        <span>Mimiq</span>
        <span style={{ color: echo.alive ? rank.color : "#ff5d73" }}>{rank.name}</span>
      </div>
      <div className="member-mark">
        <Mark address={echo.holder} color={echo.alive ? rank.color : "#ff5d73"} size={featured ? 196 : 168} />
      </div>
      <div className="member-name">
        <strong>{echo.name}</strong>
        <span>{shortAddress(echo.holder)}</span>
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
      <p className={echo.alive ? "status-live" : "status-dead"}>{echo.alive ? "Copying" : "Stopped"}</p>
    </Link>
  );
}
