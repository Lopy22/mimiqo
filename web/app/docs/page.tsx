import type { Metadata } from "next";
import type { ReactNode } from "react";
import { formatFloor, formatMinBuyUsd, publicChain, resolveWebProfile } from "@/lib/profile";

export const metadata: Metadata = { title: "Rules" };
export const dynamic = "force-dynamic";

export default function DocsPage() {
  const profile = resolveWebProfile();
  const chain = publicChain(profile);
  const symbol = chain.nativeSymbol;
  const floor = formatFloor(profile);
  const minBuy = formatMinBuyUsd(profile);
  const STEPS: { kicker: string; title: string; body: string; diagram: ReactNode }[] = [
    {
      kicker: "01",
      title: "Hold $50 of $MIMQ",
      body: `The dollar value uses the ${symbol} price and the $MIMQ pool. Holding $50 is the ticket. It does not mint a Mimiq by itself. A wallet can have one living Mimiq. After it dies, holding $50 again is enough to activate a new one. The dead one never comes back.`,
      diagram: (
        <svg viewBox="0 0 64 40" aria-hidden>
          <rect x="4" y="8" width="36" height="24" rx="2" fill="none" stroke="#2ee6c7" />
          <path d="M12 20h16M20 14v12" stroke="#2ee6c7" strokeWidth="1.4" />
          <text x="46" y="25" fill="#93a09c" fontSize="10" fontFamily="ui-monospace, monospace">$50</text>
        </svg>
      ),
    },
    {
      kicker: "02",
      title: "Activate your broker",
      body: "Come to mimiqo.xyz, connect the wallet, and click Activate Mimiq. You get one soulbound broker and a separate contract wallet. You pay the testnet gas. You do not trade from that wallet. The broker does, while they are on duty.",
      diagram: (
        <svg viewBox="0 0 64 40" aria-hidden>
          <rect x="6" y="8" width="20" height="24" rx="2" fill="none" stroke="#2ee6c7" />
          <path d="M30 20h8" stroke="#2ee6c7" strokeWidth="1.4" />
          <path d="M36 16l4 4-4 4" fill="none" stroke="#2ee6c7" strokeWidth="1.4" />
          <rect x="42" y="8" width="16" height="24" rx="2" fill="none" stroke="#2ee6c7" />
        </svg>
      ),
    },
    {
      kicker: "03",
      title: "It copies 20%",
      body: `A buy uses 20% of the Mimiq’s ${symbol}, only if that is at least ${minBuy}, and never more than 2% of the pool. A sale is copied in the same share the holder sold.`,
      diagram: (
        <svg viewBox="0 0 64 40" aria-hidden>
          <rect x="6" y="14" width="52" height="8" rx="1" fill="none" stroke="#93a09c" />
          <rect x="6" y="14" width="14" height="8" fill="#2ee6c7" />
          <text x="28" y="34" fill="#93a09c" fontSize="9" fontFamily="ui-monospace, monospace">20%</text>
        </svg>
      ),
    },
    {
      kicker: "04",
      title: "Fees split in half",
      body: `Half of trading fees stay in the treasury. Half is shared by brokers on duty. When one retires, their unclaimed share and swept ${symbol} go to the brokers still working.`,
      diagram: (
        <svg viewBox="0 0 64 40" aria-hidden>
          <rect x="26" y="4" width="12" height="12" fill="none" stroke="#2ee6c7" />
          <path d="M32 16v6M32 22l-12 8M32 22l12 8" fill="none" stroke="#2ee6c7" strokeWidth="1.2" />
          <rect x="8" y="28" width="16" height="8" fill="none" stroke="#2ee6c7" />
          <rect x="40" y="28" width="16" height="8" fill="none" stroke="#2ee6c7" />
        </svg>
      ),
    },
    {
      kicker: "05",
      title: "Under $10, they retire",
      body: "Only a sale or transfer that leaves less than $10 of $MIMQ retires the broker. A price drop, with the tokens unmoved, does not.",
      diagram: (
        <svg viewBox="0 0 64 40" aria-hidden>
          <path d="M6 28h52" stroke="#93a09c" />
          <path d="M6 28V10" stroke="#ff5d73" strokeWidth="1.4" />
          <circle cx="6" cy="28" r="2" fill="#ff5d73" />
          <text x="14" y="18" fill="#ff5d73" fontSize="9" fontFamily="ui-monospace, monospace">$10</text>
        </svg>
      ),
    },
  ];

  const FAQ = [
    {
      q: "What does it refuse?",
      a: `Coins younger than 5 minutes. Pools under the ${symbol} floor (${floor} unless the setting changes). Coins the holder created. Buy fees above the pool’s normal fee. A second buy of a coin it already copied. A trade whose gas would use more than 5% of fees collected so far.`,
    },
    {
      q: "Who gets the daily prize?",
      a: "At 00:00 UTC, living Mimiqs that traded and finished in profit are ranked. Most profit wins. A tie goes to the higher percent gain, then the older Mimiq. The top three split a setting, 10% of treasury fees by default. That share is not part of the 50/50 trading-fee split.",
    },
    {
      q: "Can the operator take the fees?",
      a: `Yes. The owner and the operator can pull ${symbol} out of the distributor. Every pull emits EmergencyWithdraw. The hot key cannot add a new contract to the wallet whitelist. Only the owner can.`,
    },
    {
      q: "Is this mainnet?",
      a: chain.isTestnet
        ? `No. This site is on ${chain.chainName}, chain ${chain.chainId}. The engine, the website, and the deploy script refuse mainnet unless ALLOW_MAINNET=1. Testnet uses a practice exchange until the mainnet hook venue is available.`
        : `This profile is ${chain.chainName}, chain ${chain.chainId}. Mainnet stays blocked unless ALLOW_MAINNET=1.`,
    },
  ];

  return (
    <article className="stack">
      <header className="page-head">
        <p className="eyebrow">Rules</p>
        <h1>How a wallet activates a broker.</h1>
        <p className="hero-copy">$MIMQ is the coin. A Mimiq is your broker. {symbol} is what that broker spends while on duty. Activation is opt-in on mimiqo.xyz. A transfer of $MIMQ never mints a Mimiq on its own.</p>
      </header>
      <ol className="steps">
        {STEPS.map((step) => (
          <li key={step.kicker}>
            <div className="step-diagram">{step.diagram}</div>
            <div>
              <p className="eyebrow">{step.kicker}</p>
              <h2>{step.title}</h2>
              <p>{step.body}</p>
            </div>
          </li>
        ))}
      </ol>
      <section className="stack" id="risk">
        <h2>Risk</h2>
        <p className="hero-copy">The owner and the operator can emergency-withdraw fees. That power is real, and every use is logged.</p>
      </section>
      <section className="stack">
        <h2>Questions</h2>
        <div className="faq">
          {FAQ.map((item) => (
            <details key={item.q}>
              <summary>{item.q}</summary>
              <p>{item.a}</p>
            </details>
          ))}
        </div>
      </section>
    </article>
  );
}
