#!/usr/bin/env node
/**
 * Deploy Mimiqo to the selected testnet profile: Ink Sepolia (763373) or Elysium Testnet (99801).
 * Stops before any transaction if the key is missing, the RPC chain id does not match,
 * the profile is mainnet, or the deployer does not have enough native coin.
 * Never prints the private key.
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadEnvFile } from "../scripts/lib/env.mjs";
import {
  assertLiveChain,
  assertTestnetProfile,
  formatNative,
  resolveProfile,
  rpcUrlFor,
  seedNativeWei,
} from "../chains/load.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
loadEnvFile(path.join(ROOT, ".env"));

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
const SEED = seedNativeWei(profile);
const GAS_CUSHION = BigInt(profile.gasCushionWei);
const NEEDED = SEED * 5n + GAS_CUSHION;
const SYMBOL = profile.nativeSymbol;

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

try {
  assertLiveChain(chainId, profile);
} catch (error) {
  fail(error instanceof Error ? error.message : String(error));
}

const key = (process.env.DEPLOYER_PRIVATE_KEY || process.env.MIMIQO_TESTNET_OWNER_KEY || "").trim();
if (!key) {
  fail(`Deploy stopped before any transaction.

The RPC is ${profile.name} (${profile.chainId}): ${RPC}

What you need to give me:
1. MIMIQO_TESTNET_OWNER_KEY or DEPLOYER_PRIVATE_KEY — a key that exists only for this testnet. Put it in a local .env copied from .env.example. Do not commit that file.
2. Testnet ${SYMBOL} on that key's address. This deploy seeds five practice pools and needs about ${formatNative(NEEDED)} ${SYMBOL} (seed plus gas). Chain ${profile.chainId}, explorer ${profile.explorerUrl}.

I will not deploy to mainnet (Ink 57073 or Elysium 99901).`);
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
  fail("The deploy key is not a usable hex key. It was not printed.");
}
const balanceCall = spawnSync("cast", ["balance", deployer, "--rpc-url", RPC], { env, encoding: "utf8" });
if (balanceCall.status !== 0) {
  fail(`Could not read the ${SYMBOL} balance of ${deployer}. No transaction was sent.`);
}
const balance = BigInt(balanceCall.stdout.trim());
console.log(`Profile ${profile.id} · ${profile.name} · chain ${profile.chainId}`);
console.log(`Deployer ${deployer}`);
console.log(`Balance ${formatNative(balance)} ${SYMBOL}. This deploy needs about ${formatNative(NEEDED)} ${SYMBOL}.`);
if (balance < NEEDED) {
  fail(`Deploy stopped before any transaction.

Fund ${deployer} with testnet ${SYMBOL} on chain ${profile.chainId}.
It has ${formatNative(balance)} ${SYMBOL} and needs about ${formatNative(NEEDED)} ${SYMBOL}.
Explorer: ${profile.explorerUrl}
RPC: ${RPC}`);
}

const forge = spawnSync(
  "forge",
  ["script", "script/DeployTestnet.s.sol:DeployTestnet", "--rpc-url", RPC, "--broadcast", "--slow"],
  {
    cwd: path.join(ROOT, "contracts"),
    env: {
      ...env,
      DEPLOYER_PRIVATE_KEY: key.startsWith("0x") ? key : `0x${key}`,
      SEED_NATIVE_WEI: SEED.toString(),
      SEED_HYPE_WEI: SEED.toString(),
      NATIVE_USD: String(profile.nativeUsd),
      CHAIN_ID: String(profile.chainId),
      CHAIN_PROFILE: profile.id,
    },
    encoding: "utf8",
  },
);
process.stdout.write(forge.stdout || "");
process.stderr.write(forge.stderr || "");
if (forge.status !== 0) {
  fail("Forge broadcast failed. No further transactions will be sent by this script.");
}

const wanted = ["ECHO_TOKEN", "STABLE", "ORACLE", "VENUE", "ECHO_NFT", "WALLET_IMPL", "BAY", "DISTRIBUTOR", "ROUTER", "HOOK", "ADAPTER"];
const deployed = {
  chainId: profile.chainId,
  chainName: profile.name,
  nativeSymbol: profile.nativeSymbol,
  rpcUrl: RPC,
  explorerUrl: profile.explorerUrl,
  profile: profile.id,
  deployer,
};
for (const line of `${forge.stdout}\n${forge.stderr}`.split("\n")) {
  const match = line.trim().match(/^([A-Z_]+):?\s+(0x[a-fA-F0-9]{40})$/);
  if (match && (wanted.includes(match[1]) || match[1].startsWith("MEME_") || match[1] === "DEPLOYER")) {
    deployed[match[1]] = match[2];
  }
}
mkdirSync(path.join(ROOT, "deployments"), { recursive: true });
const outFile = path.join(ROOT, "deployments", `${profile.chainId}.json`);
writeFileSync(outFile, JSON.stringify(deployed, null, 2));
console.log(`Wrote deployments/${profile.chainId}.json`);
