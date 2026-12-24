import { createPublicClient, createWalletClient, formatEther, http, parseEther, type Address, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { assertLiveChain, resolveProfile, rpcUrlFor } from "./chain.js";

/**
 * Hookit $MIMQ launch note:
 * 1% base fee + 4% Fixed Hook Tax, 100% Hook -> Creator, Buyback Vesting OFF
 * = 4.6% of swap volume in ETH to FeeEscrow from day 1.
 * Always read feeEscrow() from MasterLaunchHook. Do not hardcode the escrow address.
 */

const hookAbi = [
  { type: "function", name: "feeEscrow", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
] as const;

const escrowAbi = [
  {
    type: "function",
    name: "balanceOf",
    stateMutability: "view",
    inputs: [
      { name: "account", type: "address" },
      { name: "currency", type: "address" },
    ],
    outputs: [{ type: "uint256" }],
  },
  { type: "function", name: "claim", stateMutability: "nonpayable", inputs: [{ name: "currency", type: "address" }], outputs: [] },
] as const;

const distributorAbi = [
  { type: "function", name: "deposit", stateMutability: "payable", inputs: [], outputs: [] },
] as const;

const NATIVE = "0x0000000000000000000000000000000000000000" as Address;

export type HookitClaimPlan = {
  enabled: boolean;
  dryRun: boolean;
  escrow: Address | null;
  claimableWei: bigint;
  walletBalanceWei: bigint;
  forwardWei: bigint;
  reason: string;
};

function flag(name: string, fallback = false): boolean {
  const value = process.env[name];
  if (value === undefined || value === "") return fallback;
  return value === "1" || value === "true";
}

function ethEnv(name: string, fallback: string): bigint {
  return parseEther(process.env[name] || fallback);
}

function normalizeKey(key: string): Hex {
  const trimmed = key.trim();
  return (trimmed.startsWith("0x") ? trimmed : `0x${trimmed}`) as Hex;
}

export function hookitClaimEnabled(profileId = resolveProfile().id): boolean {
  if (!flag("HOOKIT_CLAIM")) return false;
  if (profileId !== "ink" && !flag("HOOKIT_ALLOW_TESTNET")) return false;
  return true;
}

export async function planHookitClaim(): Promise<HookitClaimPlan> {
  const profile = resolveProfile();
  const dryRun = process.env.DRY_RUN !== "0";
  if (!hookitClaimEnabled(profile.id)) {
    return {
      enabled: false,
      dryRun,
      escrow: null,
      claimableWei: 0n,
      walletBalanceWei: 0n,
      forwardWei: 0n,
      reason: profile.id === "ink"
        ? "Hookit claim is off. Set HOOKIT_CLAIM=1 to enable it."
        : "Hookit claim stays off on testnet unless HOOKIT_ALLOW_TESTNET=1.",
    };
  }

  const hook = (process.env.HOOKIT_MASTER_HOOK || "").trim() as Address;
  const distributor = (process.env.MIMIQO_DISTRIBUTOR || process.env.ECHO_DISTRIBUTOR || "").trim() as Address;
  const key = (process.env.HOOKIT_LAUNCHER_KEY || "").trim();
  if (!/^0x[a-fA-F0-9]{40}$/.test(hook)) throw new Error("HOOKIT_MASTER_HOOK is required. No transaction was sent.");
  if (!/^0x[a-fA-F0-9]{40}$/.test(distributor)) throw new Error("MIMIQO_DISTRIBUTOR is required. No transaction was sent.");
  if (!key) throw new Error("HOOKIT_LAUNCHER_KEY is required. No transaction was sent.");

  const client = createPublicClient({ transport: http(rpcUrlFor(profile)) });
  const liveChain = await client.getChainId();
  assertLiveChain(liveChain, profile);

  const escrow = await client.readContract({ address: hook, abi: hookAbi, functionName: "feeEscrow" });
  if (!escrow || escrow === NATIVE) throw new Error("MasterLaunchHook.feeEscrow() returned no address. No transaction was sent.");

  const launcher = privateKeyToAccount(normalizeKey(key)).address;
  const claimableWei = await client.readContract({
    address: escrow,
    abi: escrowAbi,
    functionName: "balanceOf",
    args: [launcher, NATIVE],
  });
  const walletBalanceWei = await client.getBalance({ address: launcher });
  const minClaim = ethEnv("HOOKIT_CLAIM_MIN_ETH", "0.01");
  const gasReserve = ethEnv("HOOKIT_GAS_RESERVE_ETH", "0.002");
  const afterClaim = walletBalanceWei + claimableWei;
  const forwardWei = afterClaim > gasReserve ? afterClaim - gasReserve : 0n;

  if (claimableWei < minClaim) {
    return {
      enabled: true,
      dryRun,
      escrow,
      claimableWei,
      walletBalanceWei,
      forwardWei: 0n,
      reason: `Claimable ${formatEther(claimableWei)} ETH is below HOOKIT_CLAIM_MIN_ETH.`,
    };
  }
  if (forwardWei === 0n) {
    return {
      enabled: true,
      dryRun,
      escrow,
      claimableWei,
      walletBalanceWei,
      forwardWei,
      reason: "Nothing left to forward after HOOKIT_GAS_RESERVE_ETH.",
    };
  }
  return {
    enabled: true,
    dryRun,
    escrow,
    claimableWei,
    walletBalanceWei,
    forwardWei,
    reason: dryRun ? "Dry run. No transaction was sent." : "Ready to claim and forward.",
  };
}

export async function runHookitClaim(): Promise<HookitClaimPlan> {
  const plan = await planHookitClaim();
  console.log(
    `Hookit claim: enabled=${plan.enabled} dryRun=${plan.dryRun} escrow=${plan.escrow ?? "none"} claimable=${formatEther(plan.claimableWei)} ETH forward=${formatEther(plan.forwardWei)} ETH. ${plan.reason}`,
  );
  if (!plan.enabled || plan.dryRun || plan.forwardWei === 0n || plan.claimableWei === 0n) return plan;

  const profile = resolveProfile();
  const key = normalizeKey(process.env.HOOKIT_LAUNCHER_KEY || "");
  const account = privateKeyToAccount(key);
  const wallet = createWalletClient({ account, transport: http(rpcUrlFor(profile)) });
  const distributor = (process.env.MIMIQO_DISTRIBUTOR || process.env.ECHO_DISTRIBUTOR) as Address;

  const claimHash = await wallet.writeContract({
    address: plan.escrow!,
    abi: escrowAbi,
    functionName: "claim",
    args: [NATIVE],
    chain: null,
    account,
  });
  console.log(`Claimed Hookit fees: ${claimHash}`);

  const depositHash = await wallet.writeContract({
    address: distributor,
    abi: distributorAbi,
    functionName: "deposit",
    value: plan.forwardWei,
    chain: null,
    account,
  });
  console.log(`Forwarded ${formatEther(plan.forwardWei)} ETH to Distributor: ${depositHash}`);
  return plan;
}

const entry = process.argv[1] ?? "";
if (entry.endsWith("hookit-claim.ts") || entry.endsWith("hookit-claim.js")) {
  runHookitClaim().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
