import { minBuyUsdWad, minLiquidityWei, resolveProfile, rpcUrlFor, type ChainProfile } from "./chain.js";

export const DEFAULTS = {
  /** Copy buys with this share of the Mimiq's native coin. 20%. */
  copyBps: 2_000n,
  /** A copy buy must be worth at least $1. 18-decimal USD. */
  minBuyUsdWad: 10n ** 18n,
  /** Skip coins younger than this. Five minutes. */
  minCoinAgeSec: 5 * 60,
  /** Never buy more than this share of the pool's native coin. 2%. */
  maxLiquidityBps: 200n,
  /** Gas paid by the engine cannot exceed this share of fees collected. 5%. */
  gasFeeBps: 500n,
  /**
   * PARAMETER. Share of treasury fees paid to the daily top 3.
   * Default 10%. Not a fixed law — change WINNER_TREASURY_SHARE_BPS.
   */
  winnerShareBps: 1_000,
  mintUsdWad: 50n * 10n ** 18n,
  deathUsdWad: 10n * 10n ** 18n,
  /** Blocks are ~100ms. HTTP polling, because the public websocket returns 401. */
  pollIntervalMs: 1_000,
} as const;

export function engineDefaults(profile: ChainProfile = resolveProfile()) {
  return {
    ...DEFAULTS,
    chainId: profile.chainId,
    rpcUrl: rpcUrlFor(profile),
    explorerUrl: process.env.EXPLORER_URL || profile.explorerUrl,
    nativeSymbol: profile.nativeSymbol,
    minBuyUsdWad: minBuyUsdWad(profile),
    /** Skip pools with less native coin than this. Configurable. */
    minLiquidityHype: minLiquidityWei(profile),
  };
}

/** Kept so older tests and callers can still name the Elysium ids. Prefer profile checks. */
export const TESTNET_CHAIN_ID = 99801;
export const MAINNET_CHAIN_ID = 99901;
export const INK_SEPOLIA_CHAIN_ID = 763373;
export const INK_CHAIN_ID = 57073;
