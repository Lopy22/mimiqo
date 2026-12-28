import { bpsToPercent, sameAddress } from "./format.js";
import { sizeBuy, sizeSell } from "./sizing.js";
import type { BuyContext, Decision, SellContext, SpawnContext } from "./types.js";

/**
 * Decide whether to copy one holder buy.
 * Order: dead, holder created the coin, too young, thin pool, anti-snipe fee,
 * already copied once, then size. $MIMIQ is not excluded.
 */
export function decideBuy(ctx: BuyContext): Decision {
  if (!ctx.echoAlive) {
    return { kind: "skip", code: "echo_not_alive", reason: "Skipped. This Mimiq is dead." };
  }
  if (ctx.creator && sameAddress(ctx.creator, ctx.holder)) {
    return {
      kind: "skip",
      code: "owner_created_coin",
      reason: "Skipped. The holder created this coin, and a Mimiq never buys a coin its holder created.",
    };
  }
  if (ctx.coinAgeSec < ctx.minCoinAgeSec) {
    return {
      kind: "skip",
      code: "coin_too_young",
      reason: `Skipped. This coin is only ${ctx.coinAgeSec} seconds old, and Mimiqs wait 5 minutes.`,
    };
  }
  if (ctx.liquidityHype < ctx.minLiquidityHype) {
    return {
      kind: "skip",
      code: "liquidity_below_floor",
      reason: `Skipped. The pool's ${ctx.nativeSymbol ?? "HYPE"} liquidity is under the configured floor.`,
    };
  }
  if (ctx.buyFeeBps > ctx.normalFeeBps) {
    return {
      kind: "skip",
      code: "buy_fee_above_normal",
      reason: `Skipped. The buy fee is ${bpsToPercent(BigInt(ctx.buyFeeBps))}% and the pool's normal fee is ${bpsToPercent(BigInt(ctx.normalFeeBps))}%. That is an anti-snipe window.`,
    };
  }
  if (ctx.alreadyCopied) {
    return {
      kind: "skip",
      code: "already_copied",
      reason: "Skipped. This Mimiq already bought this coin once.",
    };
  }

  const sized = sizeBuy({
    echoHypeBalance: ctx.echoHypeBalance,
    copyBps: ctx.copyBps,
    hypeUsdWad: ctx.hypeUsdWad,
    minBuyUsdWad: ctx.minBuyUsdWad,
    liquidityHype: ctx.liquidityHype,
    maxLiquidityBps: ctx.maxLiquidityBps,
    nativeSymbol: ctx.nativeSymbol,
  });
  if (!sized.ok) {
    return { kind: "skip", code: sized.code, reason: sized.reason };
  }
  return { kind: "copy_buy", code: sized.capped ? "copy_buy_capped" : "copy_buy", reason: sized.reason, amountHype: sized.amount };
}

/** Copy a holder sale in proportion. Creator and age rules do not block a sale. */
export function decideSell(ctx: SellContext): Decision {
  if (!ctx.echoAlive) {
    return { kind: "skip", code: "echo_not_alive", reason: "Skipped. This Mimiq is dead." };
  }
  if (ctx.echoPosition === 0n) {
    return {
      kind: "skip",
      code: "no_position",
      reason: "Skipped. The holder sold, but this Mimiq does not hold that coin.",
    };
  }
  const sized = sizeSell(ctx.ownerBalanceBefore, ctx.ownerSold, ctx.echoPosition);
  if (sized.amount === 0n) {
    return {
      kind: "skip",
      code: "zero_share",
      reason: "Skipped. The holder's sale is so small this Mimiq's share rounds to zero.",
    };
  }
  return {
    kind: "copy_sell",
    code: "copy_sell",
    reason: `Copied the sale. The holder sold ${bpsToPercent(sized.shareBps)}% of their bag, so this Mimiq sold the same share.`,
    amountTokens: sized.amount,
  };
}

export function decideSpawn(ctx: SpawnContext): Decision {
  if (ctx.alive) {
    return {
      kind: "skip",
      code: "already_alive",
      reason: "No second Mimiq. This wallet already has a living Mimiq.",
    };
  }
  if (ctx.valueUsdWad < ctx.mintUsdWad) {
    return {
      kind: "skip",
      code: "below_mint",
      reason: "No Mimiq yet. This wallet holds less than $50 of $MIMIQ.",
    };
  }
  if (ctx.everSpawned) {
    return {
      kind: "spawn",
      code: "spawn_next",
      reason: "Minted a new Mimiq. The last one is dead, and this wallet holds at least $50 of $MIMIQ again.",
    };
  }
  return {
    kind: "spawn",
    code: "spawn",
    reason: "Minted a Mimiq. This wallet holds at least $50 of $MIMIQ, and it has never had a Mimiq before.",
  };
}
