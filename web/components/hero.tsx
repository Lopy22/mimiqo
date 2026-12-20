import Link from "next/link";
import { MembershipCard } from "@/components/membership-card";
import type { EchoProfile } from "@/lib/present";

export function Hero({ echo }: { echo: EchoProfile }) {
  return (
    <section className="hero">
      <div className="hero-copy-col">
        <p className="eyebrow">Elysium testnet · chain 99801</p>
        <h1>Activate a broker. It trades this wallet’s tape.</h1>
        <p className="hero-copy">
          Hold at least $50 of $MIMQ, come to mimiqo.xyz, connect that wallet, and click Activate Mimiq.
          Buying the coin does not mint a broker by itself.
          Each buy the wallet makes is copied with 20% of the broker’s HYPE.
          Each sale is copied in the same share.
          The broker retires only if that wallet sells or transfers $MIMQ and has less than $10 left.
        </p>
        <div className="hero-actions">
          <Link className="btn btn-primary" href="/me#activate">Activate Mimiq</Link>
          <Link className="btn btn-ghost" href="/docs">Read the rules</Link>
        </div>
      </div>
      <MembershipCard echo={echo} featured />
    </section>
  );
}
