#!/usr/bin/env node
/**
 * Add HYPE liquidity to the KELP, DRIFT and GLASS practice pools.
 * Default 2.5 HYPE each. The 1 HYPE copy floor stays 1 HYPE.
 * Dry-run unless BROADCAST=1. Does not print private keys.
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import { loadEnvFile } from "./lib/env.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
loadEnvFile(path.join(ROOT, ".env"));

const require = createRequire(path.join(ROOT, "engine/package.json"));
const { createPublicClient, createWalletClient, http, parseAbi } = require("viem");
const { privateKeyToAccount } = require("viem/accounts");

const RPC = process.env.ELYSIM_RPC_URL || "https://testnet-rpc.elysium.kinetiq.xyz";
const HYPE_IN = BigInt(process.env.DEEPEN_HYPE_WEI || String(25n * 10n ** 17n));
const file = path.join(ROOT, "deployments/99801.json");
const deployed = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
const venue = process.env.MIMQ_VENUE || process.env.ECHO_VENUE || deployed.VENUE;
const names = ["KELP", "DRIFT", "GLASS"];
const tokens = Object.fromEntries(names.map((name) => [name, process.env[`${name}_TOKEN`] || deployed[`MEME_${name}`]]));
const missing = names.filter((name) => !tokens[name]);

function fail(message) {
  console.error(message);
  process.exit(2);
}

if (!venue || missing.length) {
  fail(`Need the venue and ${missing.join(", ") || "meme"} addresses in deployments/99801.json (MEME_KELP, MEME_DRIFT, MEME_GLASS). No transaction was sent.`);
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
  const hypeReserve = pool[4];
  const tokenReserve = pool[5];
  const tokenIn = hypeReserve > 0n ? (HYPE_IN * tokenReserve) / hypeReserve : 1_000_000n * 10n ** 18n;
  console.log(`${name} ${tokens[name]}: add ${HYPE_IN} wei HYPE and ${tokenIn} token wei. Current HYPE reserve ${hypeReserve}.`);
}

console.log("Liquidity floor for copies stays 1 HYPE. This only deepens the practice pools.");
if (process.env.BROADCAST !== "1") {
  console.log("Dry run. Set BROADCAST=1 on testnet 99801 when the deployer should send these.");
  process.exit(0);
}

const chain = await publicClient.getChainId();
if (chain !== 99801) fail(`Refusing chain ${chain}. No transaction was sent.`);
const wallet = createWalletClient({ account, transport: http(RPC) });
const chainDef = { id: 99801, name: "Elysium testnet", nativeCurrency: { name: "HYPE", symbol: "HYPE", decimals: 18 }, rpcUrls: { default: { http: [RPC] } } };
for (const name of names) {
  const pool = await publicClient.readContract({ address: venue, abi, functionName: "pools", args: [tokens[name]] });
  const tokenIn = pool[4] > 0n ? (HYPE_IN * pool[5]) / pool[4] : 1_000_000n * 10n ** 18n;
  const minted = await wallet.writeContract({ address: venue, abi, functionName: "mintMeme", args: [tokens[name], account.address, tokenIn], account, chain: chainDef });
  await publicClient.waitForTransactionReceipt({ hash: minted });
  console.log(`${name} mintMeme tx ${minted}`);
  const erc20 = parseAbi(["function approve(address spender, uint256 amount) returns (bool)"]);
  const approved = await wallet.writeContract({ address: tokens[name], abi: erc20, functionName: "approve", args: [venue, tokenIn], account, chain: chainDef });
  await publicClient.waitForTransactionReceipt({ hash: approved });
  console.log(`${name} approve tx ${approved}`);
  const added = await wallet.writeContract({ address: venue, abi, functionName: "addLiquidity", args: [tokens[name], tokenIn], value: HYPE_IN, account, chain: chainDef });
  const receipt = await publicClient.waitForTransactionReceipt({ hash: added });
  console.log(`${name} liquidity tx ${added} (${receipt.status})`);
}
