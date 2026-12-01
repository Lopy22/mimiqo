import Link from "next/link";
import { MembershipCard } from "@/components/membership-card";
import type { EchoProfile } from "@/lib/present";

export function Hero({ echo }: { echo: EchoProfile }) {
  return (
    <section className="hero">
      <div className="hero-copy-col">
        <p className="eyebrow">Elysium testnet · chain 99801</p>
        <h1>One wallet. One Mimiq. It copies the trades.</h1>
        <p className="hero-copy">
          Hold at least $50 of $MIMQ and the engine mints a soulbound membership plus a wallet.
          Each buy is copied with 20% of that wallet’s HYPE. A sale is copied in the same share.
          The Mimiq stops only if the holder sells or transfers $MIMQ and has less than $10 left.
        </p>
        <div className="hero-actions">
          <Link className="btn btn-primary" href="/me">Look up a wallet</Link>
          <Link className="btn btn-ghost" href="/docs">Read the rules</Link>
        </div>
      </div>
      <MembershipCard echo={echo} featured />
    </section>
  );
}
