import { encodeFunctionData, type Hex } from "viem";
import { assertTestnet } from "./config.js";

/**
 * Mainnet Montra addresses. Phase 1 does not call them.
 * They are written down so a later adapter can be pointed at the real launchpad
 * after someone deliberately leaves testnet.
 */
export const MAINNET_REFERENCES = {
  note: "Do not use in phase 1. The engine refuses chain 99901 and refuses this hook.",
  router: "0xc6e9a8e1a99023b67067b8a3605403b8d7b3a157",
  factory: "0x38d3ef3a06d18fa3286fb5deafe611be725fcd15",
  launchHook: "0x6b1216a40b65c83e9c9e18a562c446697b8cf8ec",
  lens: "0xb4c202910c40c3a83f6c55683460790aaec487d4",
} as const;

export const adapterAbi = [
  {
    type: "function",
    name: "claimCreatorFees",
    stateMutability: "nonpayable",
    inputs: [{ name: "poolId", type: "bytes32" }],
    outputs: [],
  },
] as const;

export const launchHookAbi = [
  {
    type: "function",
    name: "claim",
    stateMutability: "nonpayable",
    inputs: [
      { name: "poolId", type: "bytes32" },
      { name: "to", type: "address" },
    ],
    outputs: [],
  },
] as const;

export function assertHookIsMock(chainId: number, hook: string): void {
  assertTestnet(chainId);
  if (hook.toLowerCase() === MAINNET_REFERENCES.launchHook) {
    throw new Error("Refusing the mainnet Montra LaunchHook. Phase 1 claims only against the testnet mock.");
  }
}

/** Calldata for the keeper. The adapter claims from the mock hook into the Distributor. */
export function buildKeeperClaim(args: { chainId: number; adapter: Hex; poolId: Hex }): {
  to: Hex;
  data: Hex;
  value: 0n;
} {
  assertTestnet(args.chainId);
  return {
    to: args.adapter,
    data: encodeFunctionData({
      abi: adapterAbi,
      functionName: "claimCreatorFees",
      args: [args.poolId],
    }),
    value: 0n,
  };
}

/** What the adapter itself sends to a hook. Tests check this against the mock, never mainnet. */
export function buildHookClaim(args: { chainId: number; hook: Hex; poolId: Hex; distributor: Hex }): {
  to: Hex;
  data: Hex;
  value: 0n;
} {
  assertHookIsMock(args.chainId, args.hook);
  return {
    to: args.hook,
    data: encodeFunctionData({
      abi: launchHookAbi,
      functionName: "claim",
      args: [args.poolId, args.distributor],
    }),
    value: 0n,
  };
}
