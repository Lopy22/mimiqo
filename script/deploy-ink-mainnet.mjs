#!/usr/bin/env node
/**
 * Prepare or broadcast an Ink mainnet (57073) deploy against an existing Hookit $MIMQ token.
 * Default is a dry run: it checks the profile, chain id, and token, and sends nothing.
 * A broadcast happens only when ALLOW_MAINNET=1 and INK_MAINNET_BROADCAST=1.
 * Never prints the private key. Does not deploy a mock token or mock meme pools.
 */
import { spawnSync } from "node:child_process";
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
  fail("Set MIMQ_TOKEN to the live Hookit $MIMQ address. This deploy does not create a mock token. No transaction was sent.");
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

const codeResponse = await fetch(RPC, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "eth_getCode", params: [token, "latest"] }),
});
const codeJson = await codeResponse.json();
if (!codeJson.result || codeJson.result === "0x") {
  fail(`MIMQ_TOKEN ${token} has no contract code on Ink. No transaction was sent.`);
}

console.log(`Profile ${profile.id} · ${profile.name} · chain ${profile.chainId}`);
console.log(`RPC ${RPC}`);
console.log(`Explorer ${profile.explorerUrl}`);
console.log(`WETH ${profile.weth}`);
console.log(`Existing $MIMQ ${token}`);
console.log("This deploy uses the live Hookit token. It does not deploy mock pools.");

if (process.env.INK_MAINNET_BROADCAST !== "1") {
  console.log("Dry run. No transaction was sent. Set INK_MAINNET_BROADCAST=1 only after the audit, and only when you intend to deploy.");
  process.exit(0);
}

const key = (process.env.DEPLOYER_PRIVATE_KEY || "").trim();
if (!key) fail("DEPLOYER_PRIVATE_KEY is missing. No transaction was sent.");
if (!process.env.MIMQ_LAUNCH_ID) fail("MIMQ_LAUNCH_ID is missing. No transaction was sent.");
if (!process.env.NATIVE_USD) fail("NATIVE_USD is missing. No transaction was sent.");

const env = { ...process.env, PATH: `${process.env.PATH || ""}:/home/ubuntu/.foundry/bin` };
const forge = spawnSync(
  "forge",
  ["script", "script/DeployInkMainnet.s.sol:DeployInkMainnet", "--rpc-url", RPC, "--broadcast", "--slow"],
  {
    cwd: path.join(ROOT, "contracts"),
    env: {
      ...env,
      DEPLOYER_PRIVATE_KEY: key.startsWith("0x") ? key : `0x${key}`,
      MIMQ_TOKEN: token,
      CHAIN_ID: "57073",
      CHAIN_PROFILE: "ink",
    },
    encoding: "utf8",
  },
);
process.stdout.write(forge.stdout || "");
process.stderr.write(forge.stderr || "");
if (forge.status !== 0) fail("Forge broadcast failed. No further transactions will be sent by this script.");
