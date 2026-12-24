import { describe, expect, it } from "vitest";
import { CHECKPOINT_REFRESH_MS, checkpointWouldExpire, shouldRefreshCheckpoint } from "../src/price-refresh.js";
import { applyQuoteGuards, minOutForTrade } from "../src/quote.js";

describe("price checkpoint refresh", () => {
  it("refreshes immediately and again at 15 minutes, before the 1 hour expiry", () => {
    const start = 1_000_000;
    expect(shouldRefreshCheckpoint(0, start)).toBe(true);
    expect(shouldRefreshCheckpoint(start, start + CHECKPOINT_REFRESH_MS - 1)).toBe(false);
    expect(shouldRefreshCheckpoint(start, start + CHECKPOINT_REFRESH_MS)).toBe(true);
    expect(checkpointWouldExpire(start, start + CHECKPOINT_REFRESH_MS)).toBe(false);
    expect(checkpointWouldExpire(start, start + 60 * 60 * 1000)).toBe(true);
  });
});

describe("Hookit quote guards", () => {
  it("cuts a linear quote by the 5% Hookit fee, price impact, and slippage", () => {
    const quoted = 1_000_000n;
    const minOut = applyQuoteGuards(quoted, { feeAlreadyInQuote: false });
    // 1% slippage + 5% fee + 2% impact = 8%
    expect(minOut).toBe(920_000n);
  });

  it("does not double-count the fee when the Hookit router quote already includes it", async () => {
    const minOut = await minOutForTrade({
      side: "sell",
      amountIn: 100n,
      routerQuote: 1_000_000n,
      hookitQuote: 900_000n,
      mainnet: true,
    });
    // 1% slippage + 2% impact on a fee-inclusive quote
    expect(minOut).toBe(873_000n);
  });

  it("keeps the testnet path on slippage only", async () => {
    const minOut = await minOutForTrade({
      side: "buy",
      amountIn: 100n,
      routerQuote: 1_000_000n,
      mainnet: false,
    });
    expect(minOut).toBe(990_000n);
  });
});
