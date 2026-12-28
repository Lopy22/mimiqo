export type DecisionKind = "copy_buy" | "copy_sell" | "skip" | "spawn" | "hold" | "death";

export type Decision = {
  kind: DecisionKind;
  code: string;
  reason: string;
  amountHype?: bigint;
  amountTokens?: bigint;
};

export type BuyContext = {
  echoAlive: boolean;
  holder: string;
  token: string;
  /** True when this coin is $MIMQ. It is still copied. The flag is only for tests and logs. */
  tokenIsEcho?: boolean;
  creator?: string;
  coinAgeSec: number;
  minCoinAgeSec: number;
  liquidityHype: bigint;
  minLiquidityHype: bigint;
  buyFeeBps: number;
  normalFeeBps: number;
  alreadyCopied: boolean;
  echoHypeBalance: bigint;
  copyBps: bigint;
  hypeUsdWad: bigint;
  minBuyUsdWad: bigint;
  maxLiquidityBps: bigint;
  nativeSymbol?: string;
};

export type SellContext = {
  echoAlive: boolean;
  ownerBalanceBefore: bigint;
  ownerSold: bigint;
  echoPosition: bigint;
};

export type SpawnContext = {
  everSpawned: boolean;
  alive: boolean;
  valueUsdWad: bigint;
  mintUsdWad: bigint;
};

export type DeathContext = {
  balanceBefore: bigint;
  balanceAfter: bigint;
  valueUsdAfter: bigint;
  deathUsdWad: bigint;
};
