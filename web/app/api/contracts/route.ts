import { TESTNET_CONTRACTS, type ContractBook } from "@/lib/chain";

export const dynamic = "force-dynamic";

function pick(name: keyof ContractBook, envName: string): `0x${string}` {
  const value = process.env[envName] || process.env[`NEXT_PUBLIC_${envName}`];
  if (value && /^0x[a-fA-F0-9]{40}$/.test(value)) return value as `0x${string}`;
  return TESTNET_CONTRACTS[name];
}

export function GET() {
  const contracts: ContractBook = {
    bay: pick("bay", "ECHO_BAY"),
    echoToken: pick("echoToken", "ECHO_TOKEN"),
    echoNft: pick("echoNft", "ECHO_NFT"),
    venue: pick("venue", "ECHO_VENUE"),
    distributor: pick("distributor", "ECHO_DISTRIBUTOR"),
    router: pick("router", "ECHO_ROUTER"),
    oracle: pick("oracle", "ECHO_ORACLE"),
  };
  return Response.json({
    chainId: 99801,
    rpcUrl: "https://testnet-rpc.elysium.kinetiq.xyz",
    explorerUrl: "https://testnet.elysium.kinetiq.xyz",
    contracts,
  });
}
