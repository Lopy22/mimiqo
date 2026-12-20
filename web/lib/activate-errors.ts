const RULES: { test: RegExp; message: string }[] = [
  { test: /user rejected|denied|rejected the request|4001/i, message: "You cancelled the wallet request. Nothing was sent." },
  { test: /insufficient funds|insufficient balance|gas required exceeds/i, message: "This wallet does not have enough HYPE to pay the testnet gas." },
  { test: /below \$50/i, message: "This wallet holds less than $50 of $MIMQ, so it cannot activate yet." },
  { test: /\blive\b/i, message: "This wallet already has a living Mimiq. Open its profile instead of activating again." },
  { test: /paused/i, message: "Mimiqo is paused. New Mimiqs cannot be activated until the owner unpauses it." },
  { test: /\bholder\b/i, message: "This address cannot activate a Mimiq. Use the wallet that holds the $MIMQ." },
  { test: /chain|network|unrecognized chain|4902/i, message: "Switch the wallet to Elysium testnet, chain 99801, then try again." },
  { test: /rpc|timeout|network error|failed to fetch|503|429/i, message: "The testnet RPC did not answer. Wait a moment and try again." },
];

export function friendlyError(error: unknown): string {
  const raw = collect(error);
  if (/99901|mainnet/i.test(raw)) {
    return "This site will not talk to Elysium mainnet. Switch to testnet chain 99801.";
  }
  for (const rule of RULES) {
    if (rule.test.test(raw)) return rule.message;
  }
  if (/activate|execution reverted|0x0f15f4c0/i.test(raw) && /revert/i.test(raw)) {
    return "The on-chain Bay did not accept activation. If this testnet Bay was deployed before opt-in activation, it needs the updated contract before this button can mint.";
  }
  return "The activation did not go through. Check the wallet, the $50 line, and that you are on Elysium testnet, then try again.";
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
