import { encodeFunctionData, type Hex } from "viem";
import { assertLiveChain, resolveProfile } from "./chain.js";

/**
 * Mainnet reference addresses. Testnet does not call them.
 * They are written down so a later adapter can be pointed at a real launchpad
 * after someone deliberately leaves testnet. Hookit addresses are not listed
 * here because they are not verified in this repository.
 */
export const MAINNET_REFERENCES = {
  note: "Do not use on testnet. The engine refuses mainnet unless ALLOW_MAINNET=1, and refuses this Elysium Montra hook on testnet.",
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

function assertVenueChain(chainId: number): void {
  const profile = resolveProfile();
  assertLiveChain(chainId, profile);
}

export function assertHookIsMock(chainId: number, hook: string): void {
  assertVenueChain(chainId);
  if (hook.toLowerCase() === MAINNET_REFERENCES.launchHook) {
    throw new Error("Refusing the mainnet Montra LaunchHook. Testnet claims only against the mock hook.");
  }
}

/** Calldata for the keeper. The adapter claims from the mock hook into the Distributor. */
export function buildKeeperClaim(args: { chainId: number; adapter: Hex; poolId: Hex }): {
  to: Hex;
  data: Hex;
  value: 0n;
} {
  assertVenueChain(args.chainId);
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
