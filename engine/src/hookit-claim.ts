import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import {
  createPublicClient,
  createWalletClient,
  formatEther,
  http,
  parseEther,
  type Address,
  type Hex,
  type PublicClient,
  type WalletClient,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { assertLiveChain, findRepoRoot, resolveProfile, rpcUrlFor } from "./chain.js";

/**
 * Hookit $MIMQ launch note:
 * 1% base fee + 2% Fixed Hook Tax (3% total swap fee), 100% Hook -> Creator, Buyback Vesting OFF
 * = 2.6% of swap volume in ETH to FeeEscrow from day 1.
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
const ADDRESS = /^0x[a-fA-F0-9]{40}$/;

export type HookitClaimPlan = {
  enabled: boolean;
  dryRun: boolean;
  escrow: Address | null;
  distributor: Address | null;
  claimableWei: bigint;
  walletBalanceWei: bigint;
  forwardWei: bigint;
  reason: string;
};

export type ClaimClients = {
  publicClient: Pick<PublicClient, "getChainId" | "readContract" | "getBalance" | "getBytecode" | "waitForTransactionReceipt" | "estimateGas">;
  walletClient?: Pick<WalletClient, "writeContract">;
  launcher: Address;
};

function flag(name: string, fallback = false): boolean {
  const value = process.env[name];
  if (value === undefined || value === "") return fallback;
  return value === "1" || value === "true";
}

export function ethEnv(name: string, fallback: string): bigint {
  const raw = (process.env[name] || fallback).trim();
  if (!raw || raw.startsWith("-")) throw new Error(`${name} must be a non-negative ETH amount. No transaction was sent.`);
  const value = parseEther(raw);
  if (value < 0n) throw new Error(`${name} must be a non-negative ETH amount. No transaction was sent.`);
  return value;
}

function normalizeKey(key: string): Hex {
  const trimmed = key.trim();
  return (trimmed.startsWith("0x") ? trimmed : `0x${trimmed}`) as Hex;
}

function inkLaunchHook(): string {
  const file = path.join(findRepoRoot(), "chains", "ink.json");
  if (!existsSync(file)) return "";
  const profile = JSON.parse(readFileSync(file, "utf8")) as { launch?: { hookitMasterHook?: string } };
  return profile.launch?.hookitMasterHook ?? "";
}

export function resolveMasterHook(env: NodeJS.ProcessEnv = process.env): Address {
  const hook = (env.HOOKIT_MASTER_HOOK || inkLaunchHook()).trim();
  if (!ADDRESS.test(hook)) throw new Error("HOOKIT_MASTER_HOOK is required. No transaction was sent.");
  return hook as Address;
}

export function resolveDistributor(env: NodeJS.ProcessEnv = process.env): Address {
  const distributor = (env.MIMQ_DISTRIBUTOR || env.MIMIQO_DISTRIBUTOR || env.ECHO_DISTRIBUTOR || "").trim();
  if (!ADDRESS.test(distributor)) throw new Error("MIMQ_DISTRIBUTOR is required. No transaction was sent.");
  return distributor as Address;
}

export function hookitClaimEnabled(profileId = resolveProfile().id): boolean {
  if (!flag("HOOKIT_CLAIM")) return false;
  if (profileId !== "ink" && !flag("HOOKIT_ALLOW_TESTNET")) return false;
  return true;
}

export function surplusToForward(balance: bigint, gasReserve: bigint, depositGasWei: bigint): bigint {
  const keep = gasReserve + depositGasWei;
  return balance > keep ? balance - keep : 0n;
}

async function requireCode(client: ClaimClients["publicClient"], address: Address, label: string) {
  const code = await client.getBytecode({ address });
  if (!code || code === "0x") throw new Error(`${label} has no contract code. No transaction was sent.`);
}

export async function planHookitClaim(clients?: ClaimClients): Promise<HookitClaimPlan> {
  const profile = resolveProfile();
  const dryRun = process.env.DRY_RUN !== "0";
  if (!hookitClaimEnabled(profile.id)) {
    return {
      enabled: false,
      dryRun,
      escrow: null,
      distributor: null,
      claimableWei: 0n,
      walletBalanceWei: 0n,
      forwardWei: 0n,
      reason: profile.id === "ink"
        ? "Hookit claim is off. Set HOOKIT_CLAIM=1 to enable it."
        : "Hookit claim stays off on testnet unless HOOKIT_ALLOW_TESTNET=1.",
    };
  }

  const hook = resolveMasterHook();
  const distributor = resolveDistributor();
  const key = (process.env.HOOKIT_LAUNCHER_KEY || "").trim();
  if (!clients && !key) throw new Error("HOOKIT_LAUNCHER_KEY is required. No transaction was sent.");

  const client = clients?.publicClient ?? createPublicClient({ transport: http(rpcUrlFor(profile)) });
  const liveChain = await client.getChainId();
  assertLiveChain(liveChain, profile);
  await requireCode(client, hook, "HOOKIT_MASTER_HOOK");
  await requireCode(client, distributor, "MIMQ_DISTRIBUTOR");

  const escrow = await client.readContract({ address: hook, abi: hookAbi, functionName: "feeEscrow" });
  if (!escrow || escrow === NATIVE) throw new Error("MasterLaunchHook.feeEscrow() returned no address. No transaction was sent.");
  await requireCode(client, escrow, "FeeEscrow");

  const launcher = clients?.launcher ?? privateKeyToAccount(normalizeKey(key)).address;
  const claimableWei = await client.readContract({
    address: escrow,
    abi: escrowAbi,
    functionName: "balanceOf",
    args: [launcher, NATIVE],
  });
  const walletBalanceWei = await client.getBalance({ address: launcher });
  const minClaim = ethEnv("HOOKIT_CLAIM_MIN_ETH", "0.01");
  const gasReserve = ethEnv("HOOKIT_GAS_RESERVE_ETH", "0.002");
  const depositGasWei = ethEnv("HOOKIT_DEPOSIT_GAS_ETH", "0.0002");
  const afterClaim = walletBalanceWei + (claimableWei >= minClaim ? claimableWei : 0n);
  const forwardWei = surplusToForward(afterClaim, gasReserve, depositGasWei);

  if (claimableWei < minClaim && forwardWei === 0n) {
    return {
      enabled: true,
      dryRun,
      escrow,
      distributor,
      claimableWei,
      walletBalanceWei,
      forwardWei: 0n,
      reason: `Claimable ${formatEther(claimableWei)} ETH is below HOOKIT_CLAIM_MIN_ETH and no surplus is stranded.`,
    };
  }
  return {
    enabled: true,
    dryRun,
    escrow,
    distributor,
    claimableWei,
    walletBalanceWei,
    forwardWei,
    reason: dryRun ? "Dry run. No transaction was sent." : "Ready to claim and forward.",
  };
}

export async function runHookitClaim(clients?: ClaimClients): Promise<HookitClaimPlan> {
  const plan = await planHookitClaim(clients);
  console.log(
    `Hookit claim: enabled=${plan.enabled} dryRun=${plan.dryRun} escrow=${plan.escrow ?? "none"} claimable=${formatEther(plan.claimableWei)} ETH forward=${formatEther(plan.forwardWei)} ETH. ${plan.reason}`,
  );
  if (!plan.enabled || plan.dryRun || !plan.escrow || !plan.distributor) return plan;

  const profile = resolveProfile();
  const key = normalizeKey(process.env.HOOKIT_LAUNCHER_KEY || "");
  const account = clients ? undefined : privateKeyToAccount(key);
  const publicClient = (clients?.publicClient ?? createPublicClient({ transport: http(rpcUrlFor(profile)) })) as PublicClient;
  const wallet = clients?.walletClient ?? createWalletClient({ account: account!, transport: http(rpcUrlFor(profile)) });
  const launcher = clients?.launcher ?? account!.address;
  const minClaim = ethEnv("HOOKIT_CLAIM_MIN_ETH", "0.01");

  if (plan.claimableWei >= minClaim) {
    const claimHash = await wallet.writeContract({
      address: plan.escrow,
      abi: escrowAbi,
      functionName: "claim",
      args: [NATIVE],
      chain: null,
      account: account ?? launcher,
    });
    const receipt = await publicClient.waitForTransactionReceipt({ hash: claimHash });
    if (receipt.status !== "success") throw new Error(`FeeEscrow claim failed in ${claimHash}. Distributor deposit was not sent.`);
    console.log(`Claimed Hookit fees: ${claimHash}`);
  }

  const balance = await publicClient.getBalance({ address: launcher });
  const gasReserve = ethEnv("HOOKIT_GAS_RESERVE_ETH", "0.002");
  let depositGasWei = ethEnv("HOOKIT_DEPOSIT_GAS_ETH", "0.0002");
  try {
    const gas = await publicClient.estimateGas({
      account: launcher,
      to: plan.distributor,
      value: 1n,
      data: "0xd0e30db0",
    });
    const gasPrice = await publicClient.getGasPrice();
    depositGasWei = gas * gasPrice;
  } catch {
    /* keep the configured deposit gas cushion */
  }
  const forwardWei = surplusToForward(balance, gasReserve, depositGasWei);
  if (forwardWei === 0n) return { ...plan, walletBalanceWei: balance, forwardWei, reason: "Nothing left to forward after gas reserve." };

  const depositHash = await wallet.writeContract({
    address: plan.distributor,
    abi: distributorAbi,
    functionName: "deposit",
    value: forwardWei,
    chain: null,
    account: account ?? launcher,
  });
  const depositReceipt = await publicClient.waitForTransactionReceipt({ hash: depositHash });
  if (depositReceipt.status !== "success") throw new Error(`Distributor deposit failed in ${depositHash}.`);
  console.log(`Forwarded ${formatEther(forwardWei)} ETH to Distributor: ${depositHash}`);
  return { ...plan, walletBalanceWei: balance, forwardWei, reason: "Claimed and forwarded." };
}

const entry = process.argv[1] ?? "";
if (entry.endsWith("hookit-claim.ts") || entry.endsWith("hookit-claim.js")) {
  runHookitClaim().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
