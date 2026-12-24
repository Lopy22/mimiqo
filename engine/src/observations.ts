import { detectHolderTrades, type TokenTransfer } from "./detect.js";
import type { Address } from "./loop.js";

export type TransferLog = TokenTransfer & { tx: string };
export type SwapLog = { token: string; tx: string };

/** Group a block range into holder trades. Swap logs mark which tokens actually traded. */
export function tradesInRange(input: {
  transfers: TransferLog[];
  swaps: SwapLog[];
  holders: string[];
  router: string;
  venue: string;
  venues?: string[];
  balanceOf: (holder: string, token: string) => bigint;
}): { holder: Address; token: Address; side: "buy" | "sell"; tokenAmount: bigint; ownerBalanceBefore: bigint; id: string }[] {
  const byTx = new Map<string, { transfers: TokenTransfer[]; swapTokens: string[] }>();
  for (const swap of input.swaps) {
    const row = byTx.get(swap.tx) ?? { transfers: [], swapTokens: [] };
    row.swapTokens.push(swap.token);
    byTx.set(swap.tx, row);
  }
  for (const transfer of input.transfers) {
    const row = byTx.get(transfer.tx) ?? { transfers: [], swapTokens: [] };
    row.transfers.push(transfer);
    byTx.set(transfer.tx, row);
  }
  const trades: { holder: Address; token: Address; side: "buy" | "sell"; tokenAmount: bigint; ownerBalanceBefore: bigint; id: string }[] = [];
  for (const [tx, row] of byTx) {
    if (row.swapTokens.length === 0) continue;
    const detected = detectHolderTrades({
      txFrom: input.router,
      router: input.router,
      venue: input.venue,
      venues: input.venues,
      transfers: row.transfers,
      swapTokens: row.swapTokens,
      tracked: input.holders,
    });
    for (const trade of detected) {
      const after = input.balanceOf(trade.holder, trade.token);
      const before = trade.side === "sell" ? after + trade.amount : after > trade.amount ? after - trade.amount : 0n;
      trades.push({
        holder: trade.holder as Address,
        token: trade.token as Address,
        side: trade.side,
        tokenAmount: trade.amount,
        ownerBalanceBefore: trade.side === "sell" ? before : after,
        id: `${tx}-${trade.holder}-${trade.token}-${trade.side}`,
      });
    }
  }
  return trades;
}
