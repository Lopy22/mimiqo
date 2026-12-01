/** Elysium testnet. Phase 1 never speaks to mainnet. */
export const TESTNET_CHAIN_ID = 99801;
export const MAINNET_CHAIN_ID = 99901;

export const DEFAULTS = {
  chainId: TESTNET_CHAIN_ID,
  rpcUrl: "https://testnet-rpc.elysium.kinetiq.xyz",
  explorerUrl: "https://testnet.elysium.kinetiq.xyz",
  /** Copy buys with this share of the Mimiq's HYPE. 20%. */
  copyBps: 2_000n,
  /** A copy buy must be worth at least $1. 18-decimal USD. */
  minBuyUsdWad: 10n ** 18n,
  /** Skip coins younger than this. Five minutes. */
  minCoinAgeSec: 5 * 60,
  /** Skip pools with less HYPE than this. Configurable. Default 1 HYPE. */
  minLiquidityHype: 10n ** 18n,
  /** Never buy more than this share of the pool's HYPE. 2%. */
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

export function assertTestnet(chainId: number): void {
  if (chainId === MAINNET_CHAIN_ID) {
    throw new Error(
      "Refusing chain 99901 (Elysium mainnet). Mimiqo phase 1 is testnet 99801 only, and it will not send a mainnet transaction.",
    );
  }
  if (chainId !== TESTNET_CHAIN_ID) {
    throw new Error(`Refusing chain ${chainId}. Mimiqo phase 1 only runs on Elysium testnet 99801.`);
  }
}
