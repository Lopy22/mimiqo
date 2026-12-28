import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ethEnv,
  hookitClaimEnabled,
  planHookitClaim,
  resolveDistributor,
  resolveMasterHook,
  runHookitClaim,
  surplusToForward,
} from "../src/hookit-claim.js";

afterEach(() => {
  delete process.env.CHAIN_PROFILE;
  delete process.env.HOOKIT_CLAIM;
  delete process.env.HOOKIT_ALLOW_TESTNET;
  delete process.env.ALLOW_MAINNET;
  delete process.env.DRY_RUN;
  delete process.env.HOOKIT_MASTER_HOOK;
  delete process.env.MIMQ_DISTRIBUTOR;
  delete process.env.MIMIQO_DISTRIBUTOR;
  delete process.env.HOOKIT_CLAIM_MIN_ETH;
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

describe("Hookit claim safety", () => {
  it("rejects a negative ETH env amount", () => {
    process.env.HOOKIT_CLAIM_MIN_ETH = "-1";
    expect(() => ethEnv("HOOKIT_CLAIM_MIN_ETH", "0.01")).toThrow(/non-negative/);
  });

  it("resolves MIMQ_DISTRIBUTOR and the Ink master hook from chains/ink.json", () => {
    process.env.MIMQ_DISTRIBUTOR = "0x1111111111111111111111111111111111111111";
    expect(resolveDistributor()).toBe("0x1111111111111111111111111111111111111111");
    delete process.env.MIMQ_DISTRIBUTOR;
    process.env.MIMIQO_DISTRIBUTOR = "0x2222222222222222222222222222222222222222";
    expect(resolveDistributor()).toBe("0x2222222222222222222222222222222222222222");
    expect(resolveMasterHook().toLowerCase()).toBe("0xcc3481b6dbae518fb710447f8b0c6e67302f3fff");
  });

  it("waits for a successful claim receipt and forwards stranded surplus when claimable is zero", async () => {
    process.env.CHAIN_PROFILE = "ink";
    process.env.ALLOW_MAINNET = "1";
    process.env.HOOKIT_CLAIM = "1";
    process.env.DRY_RUN = "0";
    process.env.MIMQ_DISTRIBUTOR = "0x3333333333333333333333333333333333333333";
    process.env.HOOKIT_GAS_RESERVE_ETH = "0.002";
    process.env.HOOKIT_DEPOSIT_GAS_ETH = "0.0002";
    process.env.HOOKIT_CLAIM_MIN_ETH = "0.01";

    const launcher = "0x4444444444444444444444444444444444444444" as const;
    const escrow = "0x5555555555555555555555555555555555555555" as const;
    const order: string[] = [];
    const publicClient = {
      getChainId: async () => 57073,
      getBytecode: async () => "0x6000" as const,
      readContract: async ({ functionName }: { functionName: string }) => {
        if (functionName === "feeEscrow") return escrow;
        return 0n;
      },
      getBalance: async () => 10n ** 18n,
      waitForTransactionReceipt: async ({ hash }: { hash: string }) => {
        order.push(`receipt:${hash}`);
        return { status: "success" as const };
      },
      estimateGas: async () => 50_000n,
      getGasPrice: async () => 1n,
    };
    const walletClient = {
      writeContract: async ({ functionName }: { functionName: string }) => {
        order.push(functionName);
        return functionName === "claim" ? "0xclaim" : "0xdeposit";
      },
    };

    const result = await runHookitClaim({
      publicClient: publicClient as never,
      walletClient: walletClient as never,
      launcher,
    });
    expect(order).toEqual(["deposit", "receipt:0xdeposit"]);
    expect(result.forwardWei).toBe(surplusToForward(10n ** 18n, 2n * 10n ** 15n, 50_000n));
    expect(result.claimableWei).toBe(0n);
  });

  it("does not deposit when the claim receipt failed", async () => {
    process.env.CHAIN_PROFILE = "ink";
    process.env.ALLOW_MAINNET = "1";
    process.env.HOOKIT_CLAIM = "1";
    process.env.DRY_RUN = "0";
    process.env.MIMQ_DISTRIBUTOR = "0x3333333333333333333333333333333333333333";
    const launcher = "0x4444444444444444444444444444444444444444" as const;
    const escrow = "0x5555555555555555555555555555555555555555" as const;
    const writes: string[] = [];
    await expect(runHookitClaim({
      launcher,
      walletClient: {
        writeContract: async ({ functionName }: { functionName: string }) => {
          writes.push(functionName);
          return "0xclaim";
        },
      } as never,
      publicClient: {
        getChainId: async () => 57073,
        getBytecode: async () => "0x6000",
        readContract: async ({ functionName }: { functionName: string }) => (functionName === "feeEscrow" ? escrow : 10n ** 17n),
        getBalance: async () => 10n ** 18n,
        waitForTransactionReceipt: async () => ({ status: "reverted" }),
        estimateGas: async () => 1n,
        getGasPrice: async () => 1n,
      } as never,
    })).rejects.toThrow(/claim failed/);
    expect(writes).toEqual(["claim"]);
  });
});

void vi;
