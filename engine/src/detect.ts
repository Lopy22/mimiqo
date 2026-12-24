import { sameAddress } from "./format.js";

export type TokenTransfer = {
  token: string;
  from: string;
  to: string;
  amount: bigint;
};

export type DetectedTrade = {
  holder: string;
  token: string;
  side: "buy" | "sell";
  amount: bigint;
};

/**
 * Holder trades are ERC-20 transfers to or from a tracked wallet, confirmed by a swap.
 * On Uniswap v4 the Swap event's sender is the router, so tx.from is not the trader.
 * We trust the transfer legs. $MIMQ is included when it is one of the swapped tokens.
 * A plain wallet-to-wallet transfer is not a trade, so it is not copied (death watches those separately).
 */
export function detectHolderTrades(input: {
  txFrom: string;
  router: string;
  venue: string;
  venues?: string[];
  transfers: TokenTransfer[];
  swapTokens: string[];
  tracked: string[];
}): DetectedTrade[] {
  const tracked = new Set(input.tracked.map((a) => a.toLowerCase()));
  const swapped = new Set(input.swapTokens.map((a) => a.toLowerCase()));
  const router = input.router.toLowerCase();
  const venues = new Set([input.venue, ...(input.venues ?? [])].map((a) => a.toLowerCase()).filter(Boolean));
  const totals = new Map<string, DetectedTrade>();

  for (const transfer of input.transfers) {
    const token = transfer.token.toLowerCase();
    const from = transfer.from.toLowerCase();
    const to = transfer.to.toLowerCase();
    const touchesVenue =
      swapped.has(token) || from === router || to === router || venues.has(from) || venues.has(to);
    if (!touchesVenue || transfer.amount <= 0n) continue;

    const fromTracked = tracked.has(from);
    const toTracked = tracked.has(to);
    if (fromTracked === toTracked) continue;

    const side = fromTracked ? "sell" : "buy";
    const holder = fromTracked ? from : to;
    const key = `${holder}:${token}:${side}`;
    const existing = totals.get(key);
    if (existing) {
      existing.amount += transfer.amount;
    } else {
      totals.set(key, { holder, token, side, amount: transfer.amount });
    }
  }

  // tx.from is recorded so callers can see why a v4 swap was not attributed to the router.
  void input.txFrom;
  return [...totals.values()];
}

export function traderIsRouter(txFrom: string, router: string): boolean {
  return sameAddress(txFrom, router);
}
