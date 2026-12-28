import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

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
  gasWeiPerAction?: string;
  claimDustWei?: string;
  notes?: string;
  launch?: Record<string, string>;
};

const PROFILE_IDS = ["ink-sepolia", "ink", "elysium-testnet", "elysium"] as const;
const DEFAULT_PROFILE_ID = "ink-sepolia";
const MAINNET_IDS = new Set([57073, 99901]);

export function findRepoRoot(start = process.cwd()): string {
  const fromModule = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
  if (existsSync(path.join(fromModule, "chains", "ink-sepolia.json"))) return fromModule;
  let dir = path.resolve(start);
  for (let i = 0; i < 6; i += 1) {
    if (existsSync(path.join(dir, "chains", "ink-sepolia.json"))) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return fromModule;
}

function readProfileFile(id: string, root = findRepoRoot()): ChainProfile {
  const file = path.join(root, "chains", `${id}.json`);
  if (!existsSync(file)) {
    throw new Error(`Unknown chain profile "${id}". Use ink-sepolia, ink, elysium-testnet, or elysium.`);
  }
  return JSON.parse(readFileSync(file, "utf8")) as ChainProfile;
}

export function listProfiles(root = findRepoRoot()): ChainProfile[] {
  return PROFILE_IDS.map((id) => readProfileFile(id, root));
}

export function profileById(id: string, root = findRepoRoot()): ChainProfile {
  return readProfileFile(id, root);
}

export function profileByChainId(chainId: number, root = findRepoRoot()): ChainProfile {
  const match = listProfiles(root).find((profile) => Number(profile.chainId) === Number(chainId));
  if (!match) throw new Error(`No chain profile for chain id ${chainId}.`);
  return match;
}

export function resolveProfile(env: NodeJS.ProcessEnv = process.env, root = findRepoRoot()): ChainProfile {
  const named = (env.CHAIN_PROFILE || env.NEXT_PUBLIC_CHAIN_PROFILE || "").trim();
  const chainIdRaw = (env.CHAIN_ID || "").trim();
  let profile: ChainProfile;
  if (named) {
    profile = profileById(named, root);
    if (chainIdRaw && Number(chainIdRaw) !== Number(profile.chainId)) {
      throw new Error(`CHAIN_ID ${chainIdRaw} does not match profile ${profile.id} (chain ${profile.chainId}).`);
    }
  } else if (chainIdRaw) {
    profile = profileByChainId(Number(chainIdRaw), root);
  } else {
    profile = profileById(DEFAULT_PROFILE_ID, root);
  }
  return profile;
}

export function rpcUrlFor(profile: ChainProfile, env: NodeJS.ProcessEnv = process.env): string {
  return env.RPC_URL || env.ELYSIM_RPC_URL || profile.rpcUrl;
}

export function allowMainnet(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.ALLOW_MAINNET === "1" || env.ALLOW_MAINNET === "true";
}

export function assertProfileRunnable(profile: ChainProfile, env: NodeJS.ProcessEnv = process.env): void {
  if (!profile.isTestnet && !allowMainnet(env)) {
    throw new Error(
      `Refusing mainnet profile ${profile.id} (chain ${profile.chainId}). Set ALLOW_MAINNET=1 only when you intend to use ${profile.name}.`,
    );
  }
}

export function assertLiveChain(liveChainId: number, profile: ChainProfile, env: NodeJS.ProcessEnv = process.env): void {
  const live = Number(liveChainId);
  if (MAINNET_IDS.has(live) && (profile.isTestnet || !allowMainnet(env))) {
    throw new Error(
      `Refusing chain ${live} (${live === 57073 ? "Ink" : "Elysium"} mainnet). Mainnet stays blocked unless ALLOW_MAINNET=1 and a mainnet profile is selected.`,
    );
  }
  if (live !== Number(profile.chainId)) {
    throw new Error(
      `RPC chain ${live} does not match profile ${profile.id} (chain ${profile.chainId}, ${profile.name}).`,
    );
  }
  assertProfileRunnable(profile, env);
}

export function deploymentsPath(profile: ChainProfile, env: NodeJS.ProcessEnv = process.env, root = findRepoRoot()): string {
  if (env.DEPLOYMENTS_FILE) return path.resolve(env.DEPLOYMENTS_FILE);
  return path.join(root, profile.deploymentsFile);
}

export function statePath(profile: ChainProfile, env: NodeJS.ProcessEnv = process.env, root = findRepoRoot()): string {
  if (env.ENGINE_STATE_FILE) return path.resolve(env.ENGINE_STATE_FILE);
  const preferred = path.join(root, profile.stateFile);
  if (profile.chainId === 99801) {
    const legacy = path.join(root, "engine/data/state.json");
    if (!existsSync(preferred) && existsSync(legacy)) return legacy;
  }
  return preferred;
}

export function minLiquidityWei(profile: ChainProfile, env: NodeJS.ProcessEnv = process.env): bigint {
  return BigInt(env.MIN_LIQUIDITY_WEI || env.MIN_LIQUIDITY_HYPE || profile.minLiquidityWei);
}

export function minBuyUsdWad(profile: ChainProfile, env: NodeJS.ProcessEnv = process.env): bigint {
  return BigInt(env.MIN_BUY_USD_WAD || profile.minBuyUsdWad || "1000000000000000000");
}

export function gasWeiPerAction(profile: ChainProfile, env: NodeJS.ProcessEnv = process.env): bigint {
  return BigInt(env.GAS_WEI_PER_ACTION || profile.gasWeiPerAction || "200000000000000");
}

export function claimDustWei(profile: ChainProfile, env: NodeJS.ProcessEnv = process.env): bigint {
  return BigInt(env.CLAIM_DUST_WEI || profile.claimDustWei || "0");
}

let cached: ChainProfile | null = null;

export function activeProfile(): ChainProfile {
  if (!cached) cached = resolveProfile();
  return cached;
}

export function resetActiveProfile(): void {
  cached = null;
}

export function nativeSymbol(): string {
  return activeProfile().nativeSymbol;
}
