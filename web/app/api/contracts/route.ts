import { ELYSIUM_TESTNET_CONTRACTS, EMPTY_CONTRACTS, type ContractBook } from "@/lib/chain";
import { loadWebDeployments, publicChain, resolveWebProfile } from "@/lib/profile";

export const dynamic = "force-dynamic";

function asAddress(value: string | undefined): `0x${string}` | undefined {
  if (value && /^0x[a-fA-F0-9]{40}$/.test(value)) return value as `0x${string}`;
  return undefined;
}

function pick(name: keyof ContractBook, envName: string, deployed: Record<string, string>, fallback: ContractBook): `0x${string}` {
  const fromEnv = asAddress(process.env[envName] || process.env[`NEXT_PUBLIC_${envName}`]);
  if (fromEnv) return fromEnv;
  const keys: Record<keyof ContractBook, string[]> = {
    bay: ["BAY", "ECHO_BAY", "bay"],
    echoToken: ["ECHO_TOKEN", "MIMQ_TOKEN", "echoToken"],
    echoNft: ["ECHO_NFT", "echoNft"],
    venue: ["VENUE", "ECHO_VENUE", "venue"],
    distributor: ["DISTRIBUTOR", "ECHO_DISTRIBUTOR", "distributor"],
    router: ["ROUTER", "ECHO_ROUTER", "router"],
    oracle: ["ORACLE", "ECHO_ORACLE", "oracle"],
  };
  for (const key of keys[name]) {
    const found = asAddress(deployed[key]);
    if (found) return found;
  }
  return fallback[name];
}

export function GET() {
  const profile = resolveWebProfile();
  const chain = publicChain(profile);
  const deployed = loadWebDeployments(profile);
  const fallback = profile.id === "elysium-testnet" ? ELYSIUM_TESTNET_CONTRACTS : EMPTY_CONTRACTS;
  const contracts: ContractBook = {
    bay: pick("bay", "ECHO_BAY", deployed, fallback),
    echoToken: pick("echoToken", "ECHO_TOKEN", deployed, fallback),
    echoNft: pick("echoNft", "ECHO_NFT", deployed, fallback),
    venue: pick("venue", "ECHO_VENUE", deployed, fallback),
    distributor: pick("distributor", "ECHO_DISTRIBUTOR", deployed, fallback),
    router: pick("router", "ECHO_ROUTER", deployed, fallback),
    oracle: pick("oracle", "ECHO_ORACLE", deployed, fallback),
  };
  return Response.json({
    ...chain,
    contracts,
  });
}
