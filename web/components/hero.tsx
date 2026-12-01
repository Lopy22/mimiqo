import Link from "next/link";
import { MembershipCard } from "@/components/membership-card";
import type { EchoProfile } from "@/lib/present";

export function Hero({ echo }: { echo: EchoProfile }) {
  return (
    <section className="hero">
      <div className="hero-copy-col">
        <p className="eyebrow">Elysium testnet · chain 99801</p>
        <h1>Activate a broker. It copies your trades.</h1>
        <p className="hero-copy">
          Hold at least $50 of $MIMQ and Mimiqo puts one soulbound broker on your wallet.
          On duty, they copy each buy with 20% of their HYPE, and each sale in the same share.
          They retire only if you sell or transfer $MIMQ and have less than $10 left.
        </p>
        <div className="hero-actions">
          <Link className="btn btn-primary" href="/me">Activate your broker</Link>
          <Link className="btn btn-ghost" href="/docs">Read the rules</Link>
        </div>
      </div>
      <MembershipCard echo={echo} featured />
    </section>
  );
}
