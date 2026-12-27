export type ErrorChain = {
  chainName: string;
  chainId: number;
  nativeSymbol: string;
  isTestnet: boolean;
};

const DEFAULT_PROFILE = process.env.NEXT_PUBLIC_CHAIN_PROFILE || "ink-sepolia";
const DEFAULT_CHAIN_ID = Number(
  process.env.NEXT_PUBLIC_CHAIN_ID || (DEFAULT_PROFILE === "ink" ? 57073 : DEFAULT_PROFILE === "elysium" ? 99901 : DEFAULT_PROFILE === "elysium-testnet" ? 99801 : 763373),
);

const DEFAULT_CHAIN: ErrorChain = {
  chainName: process.env.NEXT_PUBLIC_CHAIN_NAME || (DEFAULT_PROFILE === "ink" ? "Ink" : DEFAULT_PROFILE === "elysium" ? "Elysium" : DEFAULT_PROFILE === "elysium-testnet" ? "Elysium Testnet" : "Ink Sepolia"),
  chainId: DEFAULT_CHAIN_ID,
  nativeSymbol: process.env.NEXT_PUBLIC_NATIVE_SYMBOL || (DEFAULT_PROFILE === "elysium" || DEFAULT_PROFILE === "elysium-testnet" ? "HYPE" : "ETH"),
  isTestnet: !(DEFAULT_PROFILE === "ink" || DEFAULT_PROFILE === "elysium" || DEFAULT_CHAIN_ID === 57073 || DEFAULT_CHAIN_ID === 99901),
};

export function friendlyError(error: unknown, chain: ErrorChain = DEFAULT_CHAIN): string {
  const raw = collect(error);
  const rules: { test: RegExp; message: string }[] = [
    { test: /user rejected|denied|rejected the request|4001/i, message: "You cancelled the wallet request. Nothing was sent." },
    { test: /insufficient funds|insufficient balance|gas required exceeds/i, message: `This wallet does not have enough ${chain.nativeSymbol} to pay the ${chain.isTestnet ? "testnet " : ""}gas.` },
    { test: /below \$50/i, message: "This wallet holds less than $50 of $MIMIQ, so it cannot activate yet." },
    { test: /\blive\b/i, message: "This wallet already has a living Mimiq. Open its profile instead of activating again." },
    { test: /paused/i, message: "Mimiqo is paused. New Mimiqs cannot be activated until the owner unpauses it." },
    { test: /\bholder\b/i, message: "This address cannot activate a Mimiq. Use the wallet that holds the $MIMIQ." },
    { test: /chain|network|unrecognized chain|4902/i, message: `Switch the wallet to ${chain.chainName}, chain ${chain.chainId}, then try again.` },
    { test: /rpc|timeout|network error|failed to fetch|503|429/i, message: "The RPC did not answer. Wait a moment and try again." },
  ];
  if (/57073|99901|mainnet/i.test(raw) && chain.isTestnet) {
    return `This site will not talk to mainnet. Switch to ${chain.chainName}, chain ${chain.chainId}.`;
  }
  for (const rule of rules) {
    if (rule.test.test(raw)) return rule.message;
  }
  if (/activate|execution reverted|0x0f15f4c0/i.test(raw) && /revert/i.test(raw)) {
    return "The on-chain Bay did not accept activation. If this Bay was deployed before opt-in activation, it needs the updated contract before this button can mint.";
  }
  return `The activation did not go through. Check the wallet, the $50 line, and that you are on ${chain.chainName}, then try again.`;
}

function collect(error: unknown): string {
  if (!error) return "";
  if (typeof error === "string") return error;
  if (error instanceof Error) {
    const extra = error as Error & { shortMessage?: string; details?: string; cause?: unknown; code?: number | string };
    return [extra.message, extra.shortMessage, extra.details, extra.code, collect(extra.cause)].filter(Boolean).join(" ");
  }
  if (typeof error === "object") {
    const item = error as { message?: string; shortMessage?: string; details?: string; code?: number | string; cause?: unknown };
    return [item.message, item.shortMessage, item.details, item.code, collect(item.cause)].filter(Boolean).join(" ");
  }
  return String(error);
}
