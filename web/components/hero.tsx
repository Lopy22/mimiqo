"use client";

import Link from "next/link";
import { MembershipCard } from "@/components/membership-card";
import { useLive } from "@/components/live-provider";
import type { EchoProfile } from "@/lib/present";

export function Hero({
  echo,
  chainName,
  chainId,
  nativeSymbol,
}: {
  echo: EchoProfile | null;
  chainName: string;
  chainId: number;
  nativeSymbol: string;
}) {
  const live = useLive();
  const liveEcho = live.book.echoes.find((item) => item.alive) ?? live.book.echoes[0] ?? null;
  const shown = live.sample ? echo : liveEcho;
  const shownChain = live.book.chainName || chainName;
  const shownId = live.book.chainId || chainId;
  const shownSymbol = live.book.nativeSymbol ?? nativeSymbol;

  return (
    <section className="hero">
      <div className="hero-copy-col">
        <p className="eyebrow">{shownChain} · chain {shownId}</p>
        <h1>Activate a Mimiq. It trades this wallet’s tape.</h1>
        <p className="hero-copy">
          Hold at least $50 of $MIMIQ, paste your wallet address on /me, and click Activate. No wallet connection is needed.
          Buying the coin does not mint a Mimiq by itself.
          Each buy the wallet makes is copied with 20% of the Mimiq’s {shownSymbol}.
          Each sale is copied in the same share.
          The Mimiq dies only if that wallet sells or transfers $MIMIQ and has less than $10 left.
        </p>
        <div className="hero-actions">
          <Link className="btn btn-primary" href="/me#activate">Activate Mimiq</Link>
          <Link className="btn btn-ghost" href="/docs">Read the rules</Link>
        </div>
      </div>
      {shown ? (
        <MembershipCard echo={shown} featured />
      ) : (
        <div className="member featured hero-empty">
          <p className="eyebrow">Live book</p>
          <strong>No Mimiqs activated yet</strong>
          <p className="hero-copy">
            No Mimiqs activated yet — hold $50 of $MIMIQ and activate the first Mimiq on <Link className="text-link" href="/me">/me</Link>.
          </p>
          <Link className="btn btn-primary" href="/me#activate">Activate the first Mimiq</Link>
        </div>
      )}
    </section>
  );
}
