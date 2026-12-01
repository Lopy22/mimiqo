import Link from "next/link";
import { Mark } from "@/components/mark";
import { rankOf } from "@/lib/rank";
import { shortAddress, type EchoProfile } from "@/lib/present";

export function MembershipCard({ echo }: { echo: EchoProfile }) {
  const rank = rankOf(echo);
  return (
    <Link href={`/mimiq/${echo.holder}`} className="member" style={{ ["--tier" as string]: rank.color }}>
      <div className="member-top">
        <span>Mimiq</span>
        <span style={{ color: rank.color }}>{rank.name}</span>
      </div>
      <Mark address={echo.holder} color={rank.color} />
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
