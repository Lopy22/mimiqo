import { readFileSync, existsSync } from "node:fs";
import { deploymentsPath, resolveProfile } from "./chain.js";
import type { Address } from "./loop.js";

export type Addresses = {
  bay: Address;
  router: Address;
  venue: Address;
  echoToken: Address;
  distributor: Address;
  oracle?: Address;
  startBlock?: bigint;
  memes: Record<string, Address>;
};

export function loadAddresses(file?: string): Addresses {
  const profile = resolveProfile();
  const resolved = file ?? deploymentsPath(profile);
  const fromFile = existsSync(resolved) ? (JSON.parse(readFileSync(resolved, "utf8")) as Record<string, string>) : {};
  const pick = (...names: string[]): string | undefined =>
    names.map((name) => process.env[name] || fromFile[name]).find(Boolean);

  const bay = pick("MIMQ_BAY", "ECHO_BAY", "BAY", "bay");
  const router = pick("MIMQ_ROUTER", "ECHO_ROUTER", "ROUTER", "router");
  const venue = pick("MIMQ_VENUE", "ECHO_VENUE", "VENUE", "venue");
  const echoToken = pick("MIMQ_TOKEN", "ECHO_TOKEN", "echoToken");
  const distributor = pick("MIMQ_DISTRIBUTOR", "ECHO_DISTRIBUTOR", "DISTRIBUTOR", "distributor");
  const missing = [
    ["ECHO_BAY", bay],
    ["ECHO_ROUTER", router],
    ["ECHO_VENUE", venue],
    ["ECHO_TOKEN", echoToken],
    ["ECHO_DISTRIBUTOR", distributor],
  ].filter(([, value]) => !value);
  if (missing.length > 0) {
    throw new Error(
      `Missing deployment addresses: ${missing.map(([name]) => name).join(", ")}. Put them in ${profile.deploymentsFile} or the environment. No transaction was sent.`,
    );
  }
  const memes: Record<string, Address> = {};
  for (const [key, value] of Object.entries(fromFile)) {
    if (key.startsWith("MEME_") && value.startsWith("0x")) memes[key.slice(5)] = value.toLowerCase() as Address;
  }
  const start = process.env.START_BLOCK || fromFile.START_BLOCK || fromFile.deployBlock;
  return {
    bay: bay!.toLowerCase() as Address,
    router: router!.toLowerCase() as Address,
    venue: venue!.toLowerCase() as Address,
    echoToken: echoToken!.toLowerCase() as Address,
    distributor: distributor!.toLowerCase() as Address,
    oracle: pick("MIMQ_ORACLE", "ECHO_ORACLE", "ORACLE", "oracle")?.toLowerCase() as Address | undefined,
    startBlock: start ? BigInt(start) : undefined,
    memes,
  };
}
