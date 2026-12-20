export const TESTNET_CHAIN_ID = 99801;
export const MAINNET_CHAIN_ID = 99901;
export const TESTNET_CHAIN_HEX = "0x185d9";
export const TESTNET_RPC = "https://testnet-rpc.elysium.kinetiq.xyz";
export const TESTNET_EXPLORER = "https://testnet.elysium.kinetiq.xyz";
export const MINT_USD = 50n * 10n ** 18n;

export type ContractBook = {
  bay: `0x${string}`;
  echoToken: `0x${string}`;
  echoNft: `0x${string}`;
  venue: `0x${string}`;
  distributor: `0x${string}`;
  router: `0x${string}`;
  oracle: `0x${string}`;
};

/** Public Elysium testnet addresses already deployed. Override with NEXT_PUBLIC_* if they change. */
export const TESTNET_CONTRACTS: ContractBook = {
  bay: "0x0826c93013424775E8f075d2b4D827592fe0291D",
  echoToken: "0xC36a528a60B725881DF04D32f9f18F587eb1655a",
  echoNft: "0xE4D5a24eC9a091314dd3DfF2B7135aC517D16eD2",
  venue: "0x2712Af113136493D371B6D50Da9bd97C891D0c40",
  distributor: "0xAB9649CF9ff7241772B52875E69cC54d7aD776FE",
  router: "0xded04a1ad86b9f309407406a65b6fe8ae00e2f7c",
  oracle: "0x96d161c20A4D7e6B3077DF8a6f4825ebfC4e6aBB",
};

export const bayAbi = [
  { type: "function", name: "activate", stateMutability: "nonpayable", inputs: [], outputs: [{ type: "address" }] },
  { type: "function", name: "holderValueUsd", stateMutability: "view", inputs: [{ name: "holder", type: "address" }], outputs: [{ type: "uint256" }] },
  { type: "function", name: "walletOf", stateMutability: "view", inputs: [{ name: "holder", type: "address" }], outputs: [{ type: "address" }] },
  { type: "function", name: "echoOf", stateMutability: "view", inputs: [{ name: "holder", type: "address" }], outputs: [{ type: "uint256" }] },
  { type: "function", name: "paused", stateMutability: "view", inputs: [], outputs: [{ type: "bool" }] },
  { type: "function", name: "predictWallet", stateMutability: "view", inputs: [{ name: "holder", type: "address" }], outputs: [{ type: "address" }] },
  { type: "function", name: "lives", stateMutability: "view", inputs: [{ name: "holder", type: "address" }], outputs: [{ type: "uint256" }] },
  { type: "function", name: "MINT_USD", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
] as const;

export const erc20Abi = [
  { type: "function", name: "balanceOf", stateMutability: "view", inputs: [{ name: "account", type: "address" }], outputs: [{ type: "uint256" }] },
  { type: "function", name: "symbol", stateMutability: "view", inputs: [], outputs: [{ type: "string" }] },
  { type: "function", name: "decimals", stateMutability: "view", inputs: [], outputs: [{ type: "uint8" }] },
] as const;

export function explorerTx(hash: string): string {
  return `${TESTNET_EXPLORER}/tx/${hash}`;
}

export function explorerAddress(address: string): string {
  return `${TESTNET_EXPLORER}/address/${address}`;
}

export function nextTokenId(holder: string, lives: bigint): string {
  const base = BigInt(holder);
  if (lives === 0n) return holder.toLowerCase();
  return `0x${(base | (lives << 160n)).toString(16)}`;
}
