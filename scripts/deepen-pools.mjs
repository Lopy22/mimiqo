#!/usr/bin/env node
/**
 * Add native-coin liquidity to the KELP, DRIFT and GLASS practice pools.
 * Size comes from the active testnet profile. The copy floor stays the profile floor.
 * Dry-run unless BROADCAST=1. Does not print private keys.
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { loadEnvFile } from "./lib/env.mjs";
import {
  assertLiveChain,
  assertTestnetProfile,
  deepenNativeWei,
  formatNative,
  loadDeployments,
  resolveProfile,
  rpcUrlFor,
} from "../chains/load.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
loadEnvFile(path.join(ROOT, ".env"));

const require = createRequire(path.join(ROOT, "engine/package.json"));
const { createPublicClient, createWalletClient, http, parseAbi } = require("viem");
const { privateKeyToAccount } = require("viem/accounts");

function fail(message) {
  console.error(message);
  process.exit(2);
}

let profile;
try {
  profile = resolveProfile(process.env, ROOT);
  assertTestnetProfile(profile);
} catch (error) {
  fail(error instanceof Error ? error.message : String(error));
}

const RPC = rpcUrlFor(profile);
const NATIVE_IN = deepenNativeWei(profile);
const deployed = loadDeployments(profile, process.env, ROOT);
const venue = process.env.MIMQ_VENUE || process.env.ECHO_VENUE || deployed.VENUE;
const names = ["KELP", "DRIFT", "GLASS"];
const tokens = Object.fromEntries(names.map((name) => [name, process.env[`${name}_TOKEN`] || deployed[`MEME_${name}`]]));
const missing = names.filter((name) => !tokens[name]);
const SYMBOL = profile.nativeSymbol;

if (!venue || missing.length) {
  fail(`Need the venue and ${missing.join(", ") || "meme"} addresses in deployments/${profile.chainId}.json (MEME_KELP, MEME_DRIFT, MEME_GLASS). No transaction was sent.`);
}
if (!process.env.DEPLOYER_PRIVATE_KEY) fail("Need DEPLOYER_PRIVATE_KEY in .env. The key is not printed. No transaction was sent.");

const abi = parseAbi([
  "function pools(address) view returns (address creator, uint256 createdAt, uint256 normalFeeBps, uint256 buyFeeBps, uint256 hypeReserve, uint256 tokenReserve, bool exists)",
  "function mintMeme(address token, address to, uint256 amount)",
  "function addLiquidity(address token, uint256 tokenAmount) payable",
]);
const publicClient = createPublicClient({ transport: http(RPC) });
const key = process.env.DEPLOYER_PRIVATE_KEY.trim();
const account = privateKeyToAccount(key.startsWith("0x") ? key : `0x${key}`);

for (const name of names) {
  const pool = await publicClient.readContract({ address: venue, abi, functionName: "pools", args: [tokens[name]] });
  const nativeReserve = pool[4];
  const tokenReserve = pool[5];
  const tokenIn = nativeReserve > 0n ? (NATIVE_IN * tokenReserve) / nativeReserve : 1_000_000n * 10n ** 18n;
  console.log(`${name} ${tokens[name]}: add ${NATIVE_IN} wei ${SYMBOL} and ${tokenIn} token wei. Current ${SYMBOL} reserve ${nativeReserve}.`);
}

console.log(`Liquidity floor for copies stays ${formatNative(profile.minLiquidityWei)} ${SYMBOL}. This only deepens the practice pools.`);
if (process.env.BROADCAST !== "1") {
  console.log(`Dry run. Set BROADCAST=1 on ${profile.name} ${profile.chainId} when the deployer should send these.`);
  process.exit(0);
}

const chain = await publicClient.getChainId();
try {
  assertLiveChain(chain, profile);
} catch (error) {
  fail(error instanceof Error ? error.message : String(error));
}
const wallet = createWalletClient({ account, transport: http(RPC) });
const chainDef = {
  id: profile.chainId,
  name: profile.name,
  nativeCurrency: { name: profile.nativeName, symbol: SYMBOL, decimals: profile.nativeDecimals },
  rpcUrls: { default: { http: [RPC] } },
};
for (const name of names) {
  const pool = await publicClient.readContract({ address: venue, abi, functionName: "pools", args: [tokens[name]] });
  const tokenIn = pool[4] > 0n ? (NATIVE_IN * pool[5]) / pool[4] : 1_000_000n * 10n ** 18n;
  const minted = await wallet.writeContract({ address: venue, abi, functionName: "mintMeme", args: [tokens[name], account.address, tokenIn], account, chain: chainDef });
  await publicClient.waitForTransactionReceipt({ hash: minted });
  console.log(`${name} mintMeme tx ${minted}`);
  const erc20 = parseAbi(["function approve(address spender, uint256 amount) returns (bool)"]);
  const approved = await wallet.writeContract({ address: tokens[name], abi: erc20, functionName: "approve", args: [venue, tokenIn], account, chain: chainDef });
  await publicClient.waitForTransactionReceipt({ hash: approved });
  console.log(`${name} approve tx ${approved}`);
  const added = await wallet.writeContract({ address: venue, abi, functionName: "addLiquidity", args: [tokens[name], tokenIn], value: NATIVE_IN, account, chain: chainDef });
  const receipt = await publicClient.waitForTransactionReceipt({ hash: added });
  console.log(`${name} liquidity tx ${added} (${receipt.status})`);
}
