import { afterEach, describe, expect, it } from "vitest";
import { hookitClaimEnabled, planHookitClaim } from "../src/hookit-claim.js";

afterEach(() => {
  delete process.env.CHAIN_PROFILE;
  delete process.env.HOOKIT_CLAIM;
  delete process.env.HOOKIT_ALLOW_TESTNET;
  delete process.env.ALLOW_MAINNET;
  delete process.env.DRY_RUN;
});

describe("Hookit fee claim gate", () => {
  it("stays off by default on Ink Sepolia", async () => {
    process.env.CHAIN_PROFILE = "ink-sepolia";
    expect(hookitClaimEnabled()).toBe(false);
    const plan = await planHookitClaim();
    expect(plan.enabled).toBe(false);
    expect(plan.reason).toMatch(/testnet/);
  });

  it("stays off on Ink mainnet until HOOKIT_CLAIM=1", async () => {
    process.env.CHAIN_PROFILE = "ink";
    process.env.ALLOW_MAINNET = "1";
    expect(hookitClaimEnabled()).toBe(false);
    const plan = await planHookitClaim();
    expect(plan.enabled).toBe(false);
    expect(plan.dryRun).toBe(true);
  });
});
