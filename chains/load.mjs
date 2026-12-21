import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const CHAINS_DIR = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(CHAINS_DIR, "..");

export const PROFILE_IDS = ["ink-sepolia", "ink", "elysium-testnet", "elysium"];
export const DEFAULT_PROFILE_ID = "ink-sepolia";

const MAINNET_IDS = new Set([57073, 99901]);
const TESTNET_IDS = new Set([763373, 99801]);

export function repoPath(...parts) {
  return path.join(REPO_ROOT, ...parts);
}

export function findRepoRoot(start = process.cwd()) {
  let dir = path.resolve(start);
  for (let i = 0; i < 6; i += 1) {
    if (existsSync(path.join(dir, "chains", "ink-sepolia.json"))) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return REPO_ROOT;
}

function readProfileFile(id, root = REPO_ROOT) {
  const file = path.join(root, "chains", `${id}.json`);
  if (!existsSync(file)) {
    throw new Error(`Unknown chain profile "${id}". Use ink-sepolia, ink, elysium-testnet, or elysium.`);
  }
  return JSON.parse(readFileSync(file, "utf8"));
}

export function listProfiles(root = findRepoRoot()) {
  return PROFILE_IDS.map((id) => readProfileFile(id, root));
}

export function profileById(id, root = findRepoRoot()) {
  return readProfileFile(id, root);
}

export function profileByChainId(chainId, root = findRepoRoot()) {
  const match = listProfiles(root).find((profile) => Number(profile.chainId) === Number(chainId));
  if (!match) throw new Error(`No chain profile for chain id ${chainId}.`);
  return match;
}

function envFlag(name, env = process.env) {
  const value = env[name];
  return value === "1" || value === "true" || value === "yes";
}

/**
 * Resolve the active chain profile.
 * CHAIN_PROFILE / NEXT_PUBLIC_CHAIN_PROFILE wins, then CHAIN_ID, then ink-sepolia.
 */
export function resolveProfile(env = process.env, root = findRepoRoot()) {
  const named = (env.CHAIN_PROFILE || env.NEXT_PUBLIC_CHAIN_PROFILE || "").trim();
  const chainIdRaw = (env.CHAIN_ID || env.NEXT_PUBLIC_CHAIN_ID || "").trim();
  let profile;
  if (named) {
    profile = profileById(named, root);
    if (chainIdRaw && Number(chainIdRaw) !== Number(profile.chainId)) {
      throw new Error(
        `CHAIN_ID ${chainIdRaw} does not match profile ${profile.id} (chain ${profile.chainId}).`,
      );
    }
  } else if (chainIdRaw) {
    profile = profileByChainId(Number(chainIdRaw), root);
  } else {
    profile = profileById(DEFAULT_PROFILE_ID, root);
  }
  return profile;
}

export function rpcUrlFor(profile, env = process.env) {
  return env.RPC_URL || env.ELYSIM_RPC_URL || env.NEXT_PUBLIC_RPC_URL || profile.rpcUrl;
}

export function allowMainnet(env = process.env) {
  return envFlag("ALLOW_MAINNET", env);
}

export function assertProfileRunnable(profile, env = process.env) {
  if (!profile.isTestnet && !allowMainnet(env)) {
    throw new Error(
      `Refusing mainnet profile ${profile.id} (chain ${profile.chainId}). Set ALLOW_MAINNET=1 only when you intend to use ${profile.name}.`,
    );
  }
}

export function assertLiveChain(liveChainId, profile, env = process.env) {
  const live = Number(liveChainId);
  if (MAINNET_IDS.has(live) && !allowMainnet(env)) {
    throw new Error(
      `Refusing chain ${live} (${live === 57073 ? "Ink" : "Elysium"} mainnet). Mainnet stays blocked unless ALLOW_MAINNET=1.`,
    );
  }
  if (live !== Number(profile.chainId)) {
    throw new Error(
      `RPC chain ${live} does not match profile ${profile.id} (chain ${profile.chainId}, ${profile.name}). No transaction was sent.`,
    );
  }
  assertProfileRunnable(profile, env);
}

export function assertTestnetProfile(profile) {
  if (!profile.isTestnet || MAINNET_IDS.has(Number(profile.chainId))) {
    throw new Error(
      `Refusing ${profile.name} (chain ${profile.chainId}). Testnet scripts only run on Ink Sepolia 763373 or Elysium Testnet 99801. No transaction was sent.`,
    );
  }
  if (!TESTNET_IDS.has(Number(profile.chainId))) {
    throw new Error(`Refusing chain ${profile.chainId}. Testnet scripts only accept 763373 or 99801.`);
  }
}

export function deploymentsPath(profile, env = process.env, root = findRepoRoot()) {
  if (env.DEPLOYMENTS_FILE) return path.resolve(env.DEPLOYMENTS_FILE);
  return path.join(root, profile.deploymentsFile);
}

export function statePath(profile, env = process.env, root = findRepoRoot()) {
  if (env.ENGINE_STATE_FILE) return path.resolve(env.ENGINE_STATE_FILE);
  return path.join(root, profile.stateFile);
}

export function seedNativeWei(profile, env = process.env) {
  const raw = env.SEED_NATIVE_WEI || env.SEED_HYPE_WEI || profile.seedNativeWei;
  return BigInt(raw);
}

export function deepenNativeWei(profile, env = process.env) {
  const raw = env.DEEPEN_NATIVE_WEI || env.DEEPEN_HYPE_WEI || profile.deepenNativeWei;
  return BigInt(raw);
}

export function minLiquidityWei(profile, env = process.env) {
  const raw = env.MIN_LIQUIDITY_WEI || env.MIN_LIQUIDITY_HYPE || profile.minLiquidityWei;
  return BigInt(raw);
}

export function formatNative(wei, decimals = 18) {
  const value = BigInt(wei);
  const base = 10n ** BigInt(decimals);
  const whole = value / base;
  const frac = (value % base) / 10n ** BigInt(Math.max(0, decimals - 4));
  return `${whole}.${frac.toString().padStart(4, "0")}`;
}

export function loadDeployments(profile, env = process.env, root = findRepoRoot()) {
  const file = deploymentsPath(profile, env, root);
  if (!existsSync(file)) return {};
  return JSON.parse(readFileSync(file, "utf8"));
}

export function publicChainMeta(profile, env = process.env) {
  return {
    profile: profile.id,
    chainId: Number(profile.chainId),
    chainIdHex: profile.chainIdHex,
    chainName: profile.name,
    nativeName: profile.nativeName,
    nativeSymbol: profile.nativeSymbol,
    nativeDecimals: Number(profile.nativeDecimals),
    rpcUrl: rpcUrlFor(profile, env),
    explorerUrl: env.EXPLORER_URL || profile.explorerUrl,
    isTestnet: Boolean(profile.isTestnet),
    weth: profile.weth || "",
  };
}
