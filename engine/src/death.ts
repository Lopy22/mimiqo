import type { DeathContext, Decision } from "./types.js";

/**
 * An Echo dies only when the holder sells or transfers $ECHO and what remains is worth under $10.
 * A price move with no balance change never kills. Exactly $10 stays alive.
 */
export function decideDeath(ctx: DeathContext): Decision {
  const movedDown = ctx.balanceAfter < ctx.balanceBefore;
  const under = ctx.valueUsdAfter < ctx.deathUsdWad;

  if (ctx.balanceAfter > ctx.balanceBefore) {
    return {
      kind: "hold",
      code: "balance_up",
      reason:
        "Left it alive. The holder gained $ECHO. Only a sale or transfer that drops them under $10 can kill an Echo.",
    };
  }

  if (!movedDown && under) {
    return {
      kind: "hold",
      code: "price_only",
      reason:
        "Left it alive. The price fell, but the holder did not sell or transfer. Price drops alone never kill an Echo.",
    };
  }

  if (!movedDown) {
    return {
      kind: "hold",
      code: "unchanged",
      reason: "Left it alive. The holder did not sell or transfer $ECHO.",
    };
  }

  if (!under) {
    return {
      kind: "hold",
      code: "still_above",
      reason: "Left it alive. The holder moved $ECHO, and what they have left is still worth at least $10.",
    };
  }

  return {
    kind: "death",
    code: "death",
    reason: "This Echo dies. The holder sold or transferred $ECHO and now holds less than $10.",
  };
}
