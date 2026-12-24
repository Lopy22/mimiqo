import { formatHype, formatUsdWad, hypeToUsd } from "./format.js";

export type SizeResult =
  | { ok: true; amount: bigint; capped: boolean; reason: string }
  | {
      ok: false;
      amount: 0n;
      code: "below_min_notional" | "liquidity_cap_below_min";
      reason: string;
    };

/**
 * A copy buy is 20% of the Mimiq's HYPE, at least $1, and never more than 2% of the pool.
 * If 20% is under $1, we do not top it up. If the liquidity cap pushes it under $1, we skip.
 */
export function sizeBuy(input: {
  echoHypeBalance: bigint;
  copyBps: bigint;
  hypeUsdWad: bigint;
  minBuyUsdWad: bigint;
  liquidityHype: bigint;
  maxLiquidityBps: bigint;
  nativeSymbol?: string;
}): SizeResult {
  const symbol = input.nativeSymbol ?? "HYPE";
  const minLabel = formatUsdWad(input.minBuyUsdWad);
  const desired = (input.echoHypeBalance * input.copyBps) / 10_000n;
  const desiredUsd = hypeToUsd(desired, input.hypeUsdWad);
  if (desired === 0n || desiredUsd < input.minBuyUsdWad) {
    return {
      ok: false,
      amount: 0n,
      code: "below_min_notional",
      reason: `Skipped. 20% of this Mimiq's ${symbol} is worth less than ${minLabel}.`,
    };
  }

  const cap = (input.liquidityHype * input.maxLiquidityBps) / 10_000n;
  if (desired > cap) {
    const cappedUsd = hypeToUsd(cap, input.hypeUsdWad);
    if (cap === 0n || cappedUsd < input.minBuyUsdWad) {
      return {
        ok: false,
        amount: 0n,
        code: "liquidity_cap_below_min",
        reason: `Skipped. Capping the buy at 2% of liquidity puts it under the ${minLabel} minimum.`,
      };
    }
    return {
      ok: true,
      amount: cap,
      capped: true,
      reason: `Copied the buy, but capped it at 2% of the coin's liquidity (${formatHype(cap)} ${symbol}).`,
    };
  }

  return {
    ok: true,
    amount: desired,
    capped: false,
    reason: `Copied the buy with 20% of this Mimiq's ${symbol} (${formatHype(desired)} ${symbol}).`,
  };
}

/** The Mimiq sells the same share of its bag that the holder just sold of theirs. */
export function sizeSell(ownerBalanceBefore: bigint, ownerSold: bigint, echoPosition: bigint): {
  amount: bigint;
  shareBps: bigint;
} {
  if (ownerBalanceBefore === 0n || ownerSold === 0n || echoPosition === 0n) {
    return { amount: 0n, shareBps: 0n };
  }
  const sold = ownerSold > ownerBalanceBefore ? ownerBalanceBefore : ownerSold;
  const shareBps = (sold * 10_000n) / ownerBalanceBefore;
  const amount = (echoPosition * sold) / ownerBalanceBefore;
  return { amount, shareBps };
}
