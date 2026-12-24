import { afterEach, describe, expect, it, vi } from "vitest";
import { CHECKPOINT_REFRESH_MS, checkpointWouldExpire, shouldRefreshCheckpoint } from "../src/price-refresh.js";
import { applyQuoteGuards, clearHookitLaunchCache, lookupHookitLaunch, minOutForTrade } from "../src/quote.js";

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

describe("per-token Hookit launch lookup", () => {
  afterEach(() => {
    clearHookitLaunchCache();
  });

  it("reads each token's factory launchId and venue market, then reuses the cache", async () => {
    const tokenA = "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa" as const;
    const tokenB = "0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb" as const;
    const factory = "0x8098ed381d8145682618eb2de779db0d06d4050a" as const;
    const venue = "0xcccccccccccccccccccccccccccccccccccccccc" as const;
    const readContract = vi.fn(async ({ functionName, args }: { functionName: string; args: readonly string[] }) => {
      if (functionName === "tokenLaunchId") return args[0] === tokenA ? 11n : 22n;
      if (functionName === "markets") {
        return ["0x0", 0n, args[0] === tokenA ? 11n : 22n, args[0] === tokenA ? 0 : 1, 18, true, "0x0", 0n, 100n, 0n, 0n, true];
      }
      throw new Error(functionName);
    });

    const first = await lookupHookitLaunch({ readContract } as never, { factory, token: tokenA, venue });
    const second = await lookupHookitLaunch({ readContract } as never, { factory, token: tokenB, venue });
    const again = await lookupHookitLaunch({ readContract } as never, { factory, token: tokenA, venue });

    expect(first).toEqual({ launchId: 11n, market: 0 });
    expect(second).toEqual({ launchId: 22n, market: 1 });
    expect(again).toEqual({ launchId: 11n, market: 0 });
    expect(readContract).toHaveBeenCalledTimes(4);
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
