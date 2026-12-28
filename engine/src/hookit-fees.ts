import { type Address, type PublicClient } from "viem";
import { resolveProfile } from "./chain.js";
import { INK_HOOKIT_CREATOR, INK_MASTER_HOOK } from "./config.js";
import type { EngineState } from "./loop.js";

const NATIVE = "0x0000000000000000000000000000000000000000" as Address;
const ADDRESS = /^0x[a-fA-F0-9]{40}$/;

const hookAbi = [
  { type: "function", name: "feeEscrow", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
] as const;

const escrowAbi = [
  {
    type: "function",
    name: "balanceOf",
    stateMutability: "view",
    inputs: [
      { name: "account", type: "address" },
      { name: "currency", type: "address" },
    ],
    outputs: [{ type: "uint256" }],
  },
] as const;

const oracleAbi = [
  { type: "function", name: "hypePriceUsd", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
] as const;

let cachedEscrow: Address | null = null;

export function resetFeeEscrowCache() {
  cachedEscrow = null;
}

function asAddress(value: string | undefined): Address | null {
  const trimmed = (value || "").trim();
  return ADDRESS.test(trimmed) ? (trimmed as Address) : null;
}

export function resolveMasterHook(profileId = resolveProfile().id): Address | null {
  const fromEnv = asAddress(process.env.HOOKIT_MASTER_HOOK);
  if (fromEnv) return fromEnv;
  if (profileId === "ink") return INK_MASTER_HOOK;
  return null;
}

export function resolveHookitCreator(profileId = resolveProfile().id): Address | null {
  const fromEnv = asAddress(process.env.HOOKIT_CREATOR_ADDRESS);
  if (fromEnv) return fromEnv;
  if (profileId === "ink") return INK_HOOKIT_CREATOR;
  return null;
}

export async function resolveFeeEscrow(client: Pick<PublicClient, "readContract">, profileId = resolveProfile().id): Promise<Address | null> {
  if (cachedEscrow) return cachedEscrow;
  const hook = resolveMasterHook(profileId);
  if (!hook) return null;
  const escrow = await client.readContract({ address: hook, abi: hookAbi, functionName: "feeEscrow" });
  if (!escrow || escrow === NATIVE) return null;
  cachedEscrow = escrow;
  return escrow;
}

/** Read-only Hookit escrow balance. Keeps the last known unclaimed amount if the RPC fails. */
export async function refreshHookitFees(input: {
  client: PublicClient;
  state: EngineState;
  oracle?: Address;
}): Promise<void> {
  const profile = resolveProfile();
  try {
    const escrow = await resolveFeeEscrow(input.client, profile.id);
    const creator = resolveHookitCreator(profile.id);
    if (!escrow || !creator) return;
    const balance = await input.client.readContract({
      address: escrow,
      abi: escrowAbi,
      functionName: "balanceOf",
      args: [creator, NATIVE],
    });
    input.state.unclaimedFees = balance.toString();
    input.state.feeEscrowAddress = escrow;
  } catch {
    input.state.unclaimedFees = input.state.unclaimedFees ?? "0";
    input.state.feeEscrowAddress = input.state.feeEscrowAddress ?? null;
  }

  if (!input.oracle) return;
  try {
    const price = await input.client.readContract({
      address: input.oracle,
      abi: oracleAbi,
      functionName: "hypePriceUsd",
    });
    if (price > 0n) input.state.ethUsd = Number(price) / 1e18;
  } catch {
    /* keep the last known ETH/USD price */
  }
}
