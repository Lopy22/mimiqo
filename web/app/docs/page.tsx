import type { Metadata } from "next";
import { EchoSigil } from "@/components/echo-sigil";

export const metadata: Metadata = { title: "How it works" };

const sections = [
  {
    title: "What an Echo is",
    body: "An Echo is a badge and a wallet that grow for one person. The badge is an NFT that cannot be sent, sold, or approved. The wallet is a separate contract that holds the HYPE and the coins the Echo buys. You do not trade from that wallet yourself. The engine does.",
  },
  {
    title: "How a wallet gets one",
    body: "When a wallet holds at least $50 of $ECHO, the engine mints one Echo. That wallet can never get a second one, even after the first dies. The dollar value uses the HYPE price from an on-chain pool, and the $ECHO price from its pool.",
  },
  {
    title: "What it copies",
    body: "It watches the holder's buys and sells, including buys and sells of $ECHO itself. A buy is copied with 20% of the HYPE sitting in the Echo, and only if that 20% is worth at least $1. The buy is also capped at 2% of the coin's liquidity. A sale is copied in proportion: if the holder sells a quarter of a coin, the Echo sells a quarter of its own bag.",
  },
  {
    title: "What it refuses",
    body: "It skips a coin younger than 5 minutes. It skips a pool with too little HYPE (the floor is a setting, 1 HYPE unless changed). It never buys a coin the holder created. It skips a coin whose buy fee is higher than the pool's normal fee, which is how launchpads punish the first buyers. It buys each coin only once. It will not pay for a trade if gas would use more than 5% of the fees collected so far.",
  },
  {
    title: "When it dies",
    body: "If the holder sells or transfers $ECHO and what they have left is worth under $10, the Echo dies. The engine sells the Echo's coins first. Then the contract sweeps the HYPE and shares it across the Echoes that are still alive. If the price of $ECHO falls but the holder does not move their tokens, the Echo stays. Price alone never kills.",
  },
  {
    title: "Where the fees go",
    body: "Trading fees are sent to a distributor. Half stays in the treasury. Half is split equally across living Echoes, and each Echo can claim its share into its wallet. When an Echo dies, its unclaimed share and its swept HYPE go to the survivors, not back through the 50/50 split.",
  },
  {
    title: "The daily three",
    body: "At 00:00 UTC, living Echoes that traded and finished in profit are ranked. The most profit wins. A tie goes to the higher percent gain, then to the older Echo. The top three split a share of treasury fees. That share is a setting. The default is 10%. It is not burned into the split of trading fees.",
  },
  {
    title: "The emergency withdraw",
    body: "The owner and the operator can pull HYPE out of the distributor. This was kept on purpose. Every pull emits EmergencyWithdraw, with who called it, where the HYPE went, and how much. It is a real back door. A leaked operator key can take funds. The hot key cannot, on its own, add a new contract to the wallet whitelist. Only the owner can do that.",
  },
  {
    title: "Testnet only, for now",
    body: "Phase 1 is Elysium testnet, chain 99801. The engine and the deploy script refuse mainnet, chain 99901. Montra, the launchpad this will use later, is not on testnet, so testnet uses a small practice exchange, practice meme coins, and a practice HYPE/USD pool. Creator fees on mainnet will later be claimed from Montra into the distributor. That claim is built, and it is tested only against the practice hook.",
  },
];

export default function DocsPage() {
  return (
    <article className="space-y-8">
      <header className="space-y-3">
        <p className="font-mono text-[11px] tracking-[0.22em] text-[#3ee0c3] uppercase">The rules, in the open</p>
        <h1 className="text-5xl leading-[0.95] font-medium tracking-tight text-balance sm:text-6xl">How a signal becomes an Echo.</h1>
        <p className="max-w-2xl text-base leading-7 text-[#c5ddd6]">
          $ECHO is the coin. An Echo is the relic that copies a wallet. HYPE is what that relic spends.
        </p>
      </header>
      <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
        <div className="sticky top-24 hidden h-64 lg:block">
          <EchoSigil echo={{ holder: "0x3333333333333333333333333333333333333333", alive: true, tradeCount: 3, dayPnlHype: "1.1" }} />
        </div>
        <div className="grid gap-3 md:grid-cols-2">
        {sections.map((section, index) => (
          <section key={section.title} className="panel px-5 py-5">
            <p className="font-mono text-[11px] tracking-[0.2em] text-[#f0b429] uppercase">0{index + 1}</p>
            <h2 className="mt-2 text-2xl font-medium tracking-tight">{section.title}</h2>
            <p className="mt-3 text-sm leading-7 text-[#b7cdc6]">{section.body}</p>
          </section>
        ))}
        </div>
      </div>
    </article>
  );
}
