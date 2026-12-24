import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

export type ChainProfile = {
  id: string;
  chainId: number;
  chainIdHex: string;
  name: string;
  nativeName: string;
  nativeSymbol: string;
  nativeDecimals: number;
  rpcUrl: string;
  rpcFallbackUrl: string;
  explorerUrl: string;
  weth: string;
  isTestnet: boolean;
  deploymentsFile: string;
  stateFile: string;
  seedNativeWei: string;
  gasCushionWei: string;
  minLiquidityWei: string;
  deepenNativeWei: string;
  nativeUsd: number;
  minBuyUsdWad?: string;
};

export type PublicChain = {
  profile: string;
  chainId: number;
  chainIdHex: `0x${string}`;
  chainName: string;
  nativeName: string;
  nativeSymbol: string;
  nativeDecimals: number;
  nativeUsd: number;
  rpcUrl: string;
  explorerUrl: string;
  isTestnet: boolean;
};

const PROFILE_IDS = ["ink-sepolia", "ink", "elysium-testnet", "elysium"] as const;

export function findRepoRoot(start = process.cwd()): string {
  let dir = path.resolve(start);
  for (let i = 0; i < 6; i += 1) {
    if (existsSync(path.join(dir, "chains", "ink-sepolia.json"))) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return path.resolve(start, "..");
}

function readProfile(id: string, root = findRepoRoot()): ChainProfile {
  const file = path.join(root, "chains", `${id}.json`);
  if (!existsSync(file)) {
    throw new Error(`Unknown chain profile "${id}".`);
  }
  return JSON.parse(readFileSync(file, "utf8")) as ChainProfile;
}

export function resolveWebProfile(env: NodeJS.ProcessEnv = process.env): ChainProfile {
  const root = findRepoRoot();
  const named = (env.CHAIN_PROFILE || env.NEXT_PUBLIC_CHAIN_PROFILE || "").trim();
  const chainIdRaw = (env.CHAIN_ID || env.NEXT_PUBLIC_CHAIN_ID || "").trim();
  if (named) return readProfile(named, root);
  if (chainIdRaw) {
    const match = PROFILE_IDS.map((id) => readProfile(id, root)).find((profile) => String(profile.chainId) === chainIdRaw);
    if (!match) throw new Error(`No chain profile for chain id ${chainIdRaw}.`);
    return match;
  }
  return readProfile("ink-sepolia", root);
}

export function publicChain(profile = resolveWebProfile()): PublicChain {
  return {
    profile: profile.id,
    chainId: profile.chainId,
    chainIdHex: profile.chainIdHex as `0x${string}`,
    chainName: profile.name,
    nativeName: profile.nativeName,
    nativeSymbol: profile.nativeSymbol,
    nativeDecimals: profile.nativeDecimals,
    nativeUsd: profile.nativeUsd,
    rpcUrl: process.env.RPC_URL || process.env.NEXT_PUBLIC_RPC_URL || process.env.ELYSIM_RPC_URL || profile.rpcUrl,
    explorerUrl: process.env.EXPLORER_URL || process.env.NEXT_PUBLIC_EXPLORER_URL || profile.explorerUrl,
    isTestnet: profile.isTestnet,
  };
}

export function loadWebDeployments(profile = resolveWebProfile()): Record<string, string> {
  const root = findRepoRoot();
  const file = process.env.DEPLOYMENTS_FILE
    ? path.resolve(process.env.DEPLOYMENTS_FILE)
    : path.join(root, profile.deploymentsFile);
  if (!existsSync(file)) return {};
  return JSON.parse(readFileSync(file, "utf8")) as Record<string, string>;
}

export function formatFloor(profile = resolveWebProfile()): string {
  const wei = BigInt(profile.minLiquidityWei);
  const whole = wei / 10n ** 18n;
  const frac = (wei % 10n ** 18n) / 10n ** 14n;
  const amount = `${whole}.${frac.toString().padStart(4, "0")}`.replace(/0+$/, "").replace(/\.$/, "");
  return `${amount} ${profile.nativeSymbol}`;
}

export function formatMinBuyUsd(profile = resolveWebProfile()): string {
  const wad = BigInt(profile.minBuyUsdWad || "1000000000000000000");
  const whole = wad / 10n ** 18n;
  const cents = (wad % 10n ** 18n) / 10n ** 16n;
  return `$${whole}.${cents.toString().padStart(2, "0")}`;
}
