"use client";

import { formatEthValue, formatUsd, formatUsdApprox } from "@/lib/amounts";
import { useLive } from "@/components/live-provider";

function ethLabel(label: string | undefined, value: number, symbol: string): string {
  if (label && label.trim()) return label;
  return formatEthValue(value, symbol);
}

function usdText(explicit: number | null | undefined, eth: number, ethUsd: number | undefined): string | null {
  if (typeof explicit === "number" && Number.isFinite(explicit)) return formatUsd(explicit);
  return formatUsdApprox(eth, ethUsd);
}

export function TokenFeeTreasury() {
  const live = useLive();
  const symbol = live.book.nativeSymbol ?? "ETH";
  const stats = live.book.stats;
  const ethUsd = live.book.ethUsd ?? live.book.nativeUsd;
  const claimedEth = stats?.claimedFeesEth ?? stats?.totalFeesCollected ?? stats?.fees ?? 0;
  const unclaimedEth = stats?.unclaimedFeesEth ?? 0;
  const totalEth = stats?.totalTokenFeesEth ?? claimedEth + unclaimedEth;
  const claimedLabel = ethLabel(stats?.claimedFeesLabel, claimedEth, symbol);
  const unclaimedLabel = ethLabel(stats?.unclaimedFeesLabel, unclaimedEth, symbol);
  const totalLabel = ethLabel(stats?.totalTokenFeesLabel, totalEth, symbol);
  const totalUsd = usdText(stats?.totalTokenFeesUsd, totalEth, ethUsd);
  const claimedUsd = usdText(stats?.claimedFeesUsd, claimedEth, ethUsd);
  const unclaimedUsd = usdText(stats?.unclaimedFeesUsd, unclaimedEth, ethUsd);
  const escrow = stats?.feeEscrowAddress;
  const explorer = live.book.explorerUrl;

  return (
    <section className="fee-treasury panel-block" aria-label="Token Fee Treasury">
      <header className="block-head">
        <h2>Total $MIMIQ Fees</h2>
        <span>{live.sample ? "Sample" : "Live"}</span>
      </header>
      <div className="fee-treasury-body">
        <div className="fee-treasury-total">
          <strong>{totalLabel}</strong>
          {totalUsd ? <em>{totalUsd}</em> : null}
        </div>
        <div className="fee-treasury-split">
          <div>
            <span>Claimed (Treasury)</span>
            <strong>{claimedLabel}</strong>
            {claimedUsd ? <em>{claimedUsd}</em> : null}
          </div>
          <div>
            <span>
              <i className={live.sample ? "dot sample" : "dot live"} />
              To be claimed (Hookit Escrow)
            </span>
            <strong>{unclaimedLabel}</strong>
            {unclaimedUsd ? <em>{unclaimedUsd}</em> : null}
            {escrow && explorer ? (
              <a className="text-link" href={`${explorer}/address/${escrow}`} target="_blank" rel="noreferrer">
                View FeeEscrow
              </a>
            ) : null}
          </div>
        </div>
        <p className="form-hint">2.6% of every $MIMIQ swap flows here — 50% funds Mimiq capital, 50% funds daily top-3 prizes.</p>
      </div>
    </section>
  );
}
