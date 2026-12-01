#!/usr/bin/env node
/**
 * Point Bay's operator at OPERATOR_PRIVATE_KEY.
 * The deployer key signs. The operator key is a different key and is never printed.
 * Dry-run unless BROADCAST=1. This file does not send a transaction by itself.
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import { loadEnvFile } from "./lib/env.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
loadEnvFile(path.join(ROOT, ".env"));

const require = createRequire(path.join(ROOT, "engine/package.json"));
const { createPublicClient, createWalletClient, http } = require("viem");
const { privateKeyToAccount } = require("viem/accounts");

const RPC = process.env.ELYSIM_RPC_URL || "https://testnet-rpc.elysium.kinetiq.xyz";
const file = path.join(ROOT, "deployments/99801.json");
const deployed = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
const bay = process.env.MIMQ_BAY || process.env.ECHO_BAY || deployed.BAY;
const deployerKey = process.env.DEPLOYER_PRIVATE_KEY;
const operatorKey = process.env.OPERATOR_PRIVATE_KEY;

function fail(message) {
  console.error(message);
  process.exit(2);
}

if (!bay) fail("Need MIMQ_BAY, ECHO_BAY, or deployments/99801.json BAY. No transaction was sent.");
if (!deployerKey || !operatorKey) {
  fail("Need DEPLOYER_PRIVATE_KEY and a different OPERATOR_PRIVATE_KEY in .env. Neither key is printed. No transaction was sent.");
}
if (deployerKey.trim() === operatorKey.trim()) {
  fail("OPERATOR_PRIVATE_KEY must be a different key from DEPLOYER_PRIVATE_KEY. No transaction was sent.");
}

const normalize = (key) => (key.trim().startsWith("0x") ? key.trim() : `0x${key.trim()}`);
const operator = privateKeyToAccount(normalize(operatorKey)).address;
const deployer = privateKeyToAccount(normalize(deployerKey));
console.log(`Would set Bay ${bay} operator to ${operator}.`);
console.log("Dry run. Set BROADCAST=1 when the deployer should send this on testnet 99801.");

if (process.env.BROADCAST !== "1") process.exit(0);

const chain = await createPublicClient({ transport: http(RPC) }).getChainId();
if (chain !== 99801) fail(`Refusing chain ${chain}. No transaction was sent.`);

const wallet = createWalletClient({ account: deployer, transport: http(RPC) });
const hash = await wallet.writeContract({
  address: bay,
  abi: [{ type: "function", name: "setOperator", stateMutability: "nonpayable", inputs: [{ name: "nextOperator", type: "address" }], outputs: [] }],
  functionName: "setOperator",
  args: [operator],
  chain: { id: 99801, name: "Elysium testnet", nativeCurrency: { name: "HYPE", symbol: "HYPE", decimals: 18 }, rpcUrls: { default: { http: [RPC] } } },
});
console.log(`setOperator sent: ${hash}`);
const receipt = await createPublicClient({ transport: http(RPC) }).waitForTransactionReceipt({ hash });
console.log(`setOperator ${receipt.status} in block ${receipt.blockNumber}`);
