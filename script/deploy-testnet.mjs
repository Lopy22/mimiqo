#!/usr/bin/env node
/**
 * Deploy Mimiqo to Elysium testnet (chain 99801) only.
 * Stops before any transaction if the key is missing, the RPC is not testnet,
 * or the deployer does not have enough testnet HYPE.
 * Never prints the private key.
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const RPC = process.env.ELYSIM_RPC_URL || "https://testnet-rpc.elysium.kinetiq.xyz";
const TESTNET = 99801;
const MAINNET = 99901;
const SEED = BigInt(process.env.SEED_HYPE_WEI || "200000000000000000");
const GAS_CUSHION = 500000000000000000n;
const NEEDED = SEED * 5n + GAS_CUSHION;

function hype(wei) {
  const whole = wei / 10n ** 18n;
  const frac = (wei % 10n ** 18n) / 10n ** 14n;
  return `${whole}.${frac.toString().padStart(4, "0")}`;
}

function fail(message) {
  console.error(message);
  process.exit(2);
}

const requested = Number(process.env.CHAIN_ID || TESTNET);
if (requested === MAINNET) {
  fail("Refusing chain 99901 (Elysium mainnet). Mimiqo phase 1 deploys to testnet 99801 only. No transaction was sent.");
}
if (requested !== TESTNET) {
  fail(`Refusing chain ${requested}. Mimiqo phase 1 deploys to testnet 99801 only. No transaction was sent.`);
}

let chainId;
try {
  const response = await fetch(RPC, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_chainId", params: [] }),
  });
  const json = await response.json();
  if (!json.result) fail(`The testnet RPC did not return a chain id (${RPC}). No transaction was sent.`);
  chainId = Number(json.result);
} catch (error) {
  fail(`Could not reach the testnet RPC at ${RPC}. ${error instanceof Error ? error.message : error}\nNo transaction was sent.`);
}

if (chainId === MAINNET) {
  fail("The RPC is Elysium mainnet (99901). Refusing to deploy. No transaction was sent.");
}
if (chainId !== TESTNET) {
  fail(`The RPC reports chain ${chainId}, not testnet 99801. No transaction was sent.`);
}

const key = process.env.DEPLOYER_PRIVATE_KEY;
if (!key) {
  fail(`Deploy stopped before any transaction.

The RPC is Elysium testnet (99801): ${RPC}

What you need to give me:
1. DEPLOYER_PRIVATE_KEY — a key that exists only for this testnet. Put it in a local .env copied from .env.example. Do not commit that file.
2. Testnet HYPE on that key's address. This deploy seeds five practice pools and needs about ${hype(NEEDED)} HYPE (seed plus gas). Chain 99801, explorer https://testnet.elysium.kinetiq.xyz.

I will not deploy to mainnet (chain 99901).`);
}

const env = { ...process.env, PATH: `${process.env.PATH || ""}:/home/ubuntu/.foundry/bin` };
const { createRequire } = await import("node:module");
const require = createRequire(new URL("../engine/package.json", import.meta.url));
const { privateKeyToAccount } = require("viem/accounts");
let deployer;
try {
  const normalized = key.startsWith("0x") ? key : `0x${key}`;
  deployer = privateKeyToAccount(normalized).address;
} catch {
  fail("DEPLOYER_PRIVATE_KEY is not a usable hex key. It was not printed.");
}
const balanceCall = spawnSync("cast", ["balance", deployer, "--rpc-url", RPC], { env, encoding: "utf8" });
if (balanceCall.status !== 0) {
  fail(`Could not read the HYPE balance of ${deployer}. No transaction was sent.`);
}
const balance = BigInt(balanceCall.stdout.trim());
console.log(`Deployer ${deployer}`);
console.log(`Balance ${hype(balance)} HYPE. This deploy needs about ${hype(NEEDED)} HYPE.`);
if (balance < NEEDED) {
  fail(`Deploy stopped before any transaction.

Fund ${deployer} with testnet HYPE on chain 99801.
It has ${hype(balance)} HYPE and needs about ${hype(NEEDED)} HYPE.
Explorer: https://testnet.elysium.kinetiq.xyz
RPC: ${RPC}`);
}

const forge = spawnSync(
  "forge",
  ["script", "script/DeployTestnet.s.sol:DeployTestnet", "--rpc-url", RPC, "--broadcast", "--slow"],
  {
    cwd: path.join(ROOT, "contracts"),
    env: { ...env, DEPLOYER_PRIVATE_KEY: key, SEED_HYPE_WEI: SEED.toString(), CHAIN_ID: "99801" },
    encoding: "utf8",
  },
);
process.stdout.write(forge.stdout || "");
process.stderr.write(forge.stderr || "");
if (forge.status !== 0) {
  fail("Forge broadcast failed. No further transactions will be sent by this script.");
}

const wanted = ["ECHO_TOKEN", "STABLE", "ORACLE", "VENUE", "ECHO_NFT", "WALLET_IMPL", "BAY", "DISTRIBUTOR", "ROUTER", "HOOK", "ADAPTER"];
const deployed = { chainId: TESTNET, deployer };
for (const line of `${forge.stdout}\n${forge.stderr}`.split("\n")) {
  const match = line.trim().match(/^([A-Z_]+):?\s+(0x[a-fA-F0-9]{40})$/);
  if (match && (wanted.includes(match[1]) || match[1].startsWith("MEME_") || match[1] === "DEPLOYER")) {
    deployed[match[1]] = match[2];
  }
}
mkdirSync(path.join(ROOT, "deployments"), { recursive: true });
writeFileSync(path.join(ROOT, "deployments", "99801.json"), JSON.stringify(deployed, null, 2));
console.log("Wrote deployments/99801.json");
