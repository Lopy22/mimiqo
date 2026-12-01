import type { Decision } from "./types.js";

export type Ledger = { fees: bigint; spent: bigint };

export function emptyLedger(): Ledger {
  return { fees: 0n, spent: 0n };
}

/** `total` is the full fee amount from FeesDeposited, not just the treasury half. */
export function noteFees(ledger: Ledger, total: bigint): Ledger {
  return { fees: ledger.fees + total, spent: ledger.spent };
}

export function gasCap(fees: bigint, bps: bigint): bigint {
  return (fees * bps) / 10_000n;
}

/**
 * The engine pays its own gas, and will not spend more than `bps` of fees collected.
 * Default bps is 500, which is 5%. A spend that lands exactly on the cap is allowed.
 */
export function trySpendGas(
  ledger: Ledger,
  cost: bigint,
  bps = 500n,
): { ok: boolean; ledger: Ledger; code: string; reason: string } {
  if (cost <= 0n) {
    return { ok: true, ledger, code: "gas_free", reason: "Within the 5% gas budget." };
  }
  const cap = gasCap(ledger.fees, bps);
  if (ledger.spent + cost > cap) {
    return {
      ok: false,
      ledger,
      code: "gas_budget_exceeded",
      reason: "Skipped. Paying gas for this would pass the cap of 5% of fees.",
    };
  }
  return {
    ok: true,
    ledger: { fees: ledger.fees, spent: ledger.spent + cost },
    code: "gas_ok",
    reason: "Within the 5% gas budget.",
  };
}

/** Skips do not spend gas. Actions spend it, or become a skip when the cap would break. */
export function gateAction(
  decision: Decision,
  ledger: Ledger,
  gasCost: bigint,
  bps = 500n,
): { decision: Decision; ledger: Ledger } {
  if (decision.kind === "skip" || decision.kind === "hold") {
    return { decision, ledger };
  }
  const spent = trySpendGas(ledger, gasCost, bps);
  if (!spent.ok) {
    return {
      decision: { kind: "skip", code: spent.code, reason: spent.reason },
      ledger: spent.ledger,
    };
  }
  return { decision, ledger: spent.ledger };
}
