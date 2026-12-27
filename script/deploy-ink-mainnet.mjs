#!/usr/bin/env node
/**
 * Prepare or broadcast an Ink mainnet (57073) deploy against an existing Hookit $MIMIQ token.
 * Default is a dry run. A broadcast happens only when ALLOW_MAINNET=1 and INK_MAINNET_BROADCAST=1.
 * Never prints the private key. Does not deploy a mock token or mock meme pools.
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadEnvFile } from "../scripts/lib/env.mjs";
import { assertLiveChain, resolveProfile, rpcUrlFor } from "../chains/load.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
loadEnvFile(path.join(ROOT, ".env"));

function fail(message) {
  console.error(message);
  process.exit(2);
}

function resolveForge() {
  const fromPath = spawnSync("forge", ["--version"], { encoding: "utf8" });
  if (fromPath.status === 0) return "forge";
  const fallback = path.join(process.env.HOME || "", ".foundry", "bin", "forge");
  if (existsSync(fallback)) return fallback;
  fail("forge was not found on PATH. No transaction was sent.");
}

let profile;
try {
  profile = resolveProfile(process.env, ROOT);
} catch (error) {
  fail(error instanceof Error ? error.message : String(error));
}

if (profile.id !== "ink" || Number(profile.chainId) !== 57073) {
  fail(`Refusing ${profile.name} (chain ${profile.chainId}). This script is Ink mainnet 57073 only. No transaction was sent.`);
}
if (process.env.ALLOW_MAINNET !== "1") {
  fail("Refusing Ink mainnet. Set ALLOW_MAINNET=1 only when you intend to use Ink. No transaction was sent.");
}

const token = (process.env.MIMQ_TOKEN || "").trim();
if (!/^0x[a-fA-F0-9]{40}$/.test(token)) {
  fail("Set MIMQ_TOKEN to the live Hookit $MIMIQ address. This deploy does not create a mock token. No transaction was sent.");
}

const owner = (process.env.OWNER_ADDRESS || "").trim();
const operator = (process.env.OPERATOR_ADDRESS || "").trim();
if (!/^0x[a-fA-F0-9]{40}$/.test(owner) || !/^0x[a-fA-F0-9]{40}$/.test(operator)) {
  fail("OWNER_ADDRESS and OPERATOR_ADDRESS are required. No transaction was sent.");
}
if (owner.toLowerCase() === operator.toLowerCase()) {
  fail("OWNER_ADDRESS and OPERATOR_ADDRESS must be different. No transaction was sent.");
}

const RPC = rpcUrlFor(profile);
let chainId;
try {
  const response = await fetch(RPC, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_chainId", params: [] }),
  });
  const json = await response.json();
  if (!json.result) fail(`The Ink RPC did not return a chain id (${RPC}). No transaction was sent.`);
  chainId = Number(json.result);
} catch (error) {
  fail(`Could not reach the Ink RPC at ${RPC}. ${error instanceof Error ? error.message : error}\nNo transaction was sent.`);
}

try {
  assertLiveChain(chainId, profile);
} catch (error) {
  fail(error instanceof Error ? error.message : String(error));
}

async function requireCode(address, label) {
  const codeResponse = await fetch(RPC, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "eth_getCode", params: [address, "latest"] }),
  });
  const codeJson = await codeResponse.json();
  if (!codeJson.result || codeJson.result === "0x") fail(`${label} ${address} has no contract code on Ink. No transaction was sent.`);
}

await requireCode(token, "MIMQ_TOKEN");
const router = (process.env.HOOKIT_ROUTER || profile.launch?.hookitRouter || "").trim();
const factory = (process.env.HOOKIT_FACTORY || profile.launch?.hookitFactory || "").trim();
await requireCode(router, "HOOKIT_ROUTER");
await requireCode(factory, "HOOKIT_FACTORY");
const sequencer = (process.env.SEQUENCER_FEED || profile.launch?.sequencerFeed || "0xFB6acA74A4069b69C4383e8BE8f7D34e4aFeC3Fb").trim();
await requireCode(sequencer, "SEQUENCER_FEED");

console.log(`Profile ${profile.id} · ${profile.name} · chain ${profile.chainId}`);
console.log(`RPC ${RPC}`);
console.log(`Explorer ${profile.explorerUrl}`);
console.log(`WETH ${profile.weth}`);
console.log(`Existing $MIMIQ ${token}`);
console.log(`Owner ${owner}`);
console.log(`Operator ${operator}`);
console.log("This deploy uses the live Hookit token. It does not deploy mock pools.");

if (process.env.INK_MAINNET_BROADCAST !== "1") {
  console.log("Dry run. No transaction was sent. Set INK_MAINNET_BROADCAST=1 only after the audit, and only when you intend to deploy.");
  process.exit(0);
}

const key = (process.env.DEPLOYER_PRIVATE_KEY || "").trim();
if (!key) fail("DEPLOYER_PRIVATE_KEY is missing. No transaction was sent.");
if (!process.env.MIMQ_LAUNCH_ID) fail("MIMQ_LAUNCH_ID is missing. No transaction was sent.");
if (!process.env.NATIVE_USD) fail("NATIVE_USD is missing. No transaction was sent.");

const forgeBin = resolveForge();
const forge = spawnSync(
  forgeBin,
  ["script", "script/DeployInkMainnet.s.sol:DeployInkMainnet", "--rpc-url", RPC, "--broadcast", "--slow"],
  {
    cwd: path.join(ROOT, "contracts"),
    env: {
      ...process.env,
      DEPLOYER_PRIVATE_KEY: key.startsWith("0x") ? key : `0x${key}`,
      MIMQ_TOKEN: token,
      OWNER_ADDRESS: owner,
      OPERATOR_ADDRESS: operator,
      CHAIN_ID: "57073",
      CHAIN_PROFILE: "ink",
      ETH_USD_FEED: process.env.ETH_USD_FEED || profile.launch?.ethUsdFeed || "",
      ETH_USD_MAX_STALE: process.env.ETH_USD_MAX_STALE || profile.launch?.ethUsdMaxStaleSec || "7200",
      SEQUENCER_FEED: sequencer,
    },
    encoding: "utf8",
  },
);
process.stdout.write(forge.stdout || "");
process.stderr.write(forge.stderr || "");
if (forge.status !== 0) fail("Forge broadcast failed. No further transactions will be sent by this script.");

const wanted = ["ECHO_TOKEN", "ORACLE", "VENUE", "ECHO_NFT", "WALLET_IMPL", "BAY", "DISTRIBUTOR", "ROUTER", "HOOKIT_ROUTER", "HOOKIT_FACTORY", "OWNER", "OPERATOR"];
const deployed = {
  chainId: profile.chainId,
  chainName: profile.name,
  nativeSymbol: profile.nativeSymbol,
  rpcUrl: RPC,
  explorerUrl: profile.explorerUrl,
  profile: profile.id,
};
for (const line of `${forge.stdout}\n${forge.stderr}`.split("\n")) {
  const match = line.trim().match(/^([A-Z_]+):?\s+(0x[a-fA-F0-9]{40})$/);
  if (match && wanted.includes(match[1])) deployed[match[1]] = match[2];
}
mkdirSync(path.join(ROOT, "deployments"), { recursive: true });
writeFileSync(path.join(ROOT, "deployments", "57073.json"), JSON.stringify(deployed, null, 2));
console.log("Wrote deployments/57073.json");
