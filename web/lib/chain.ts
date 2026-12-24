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

export type ChainMeta = {
  profile: string;
  chainId: number;
  chainIdHex: `0x${string}`;
  chainName: string;
  nativeName: string;
  nativeSymbol: string;
  nativeDecimals: number;
  rpcUrl: string;
  explorerUrl: string;
  isTestnet: boolean;
  contracts: ContractBook;
};

function defaultIsTestnet(profile: string, chainId: number): boolean {
  if (profile === "ink" || profile === "elysium") return false;
  if (chainId === 57073 || chainId === 99901) return false;
  return true;
}

const PROFILE_DEFAULTS: Record<string, Omit<ChainMeta, "contracts" | "profile" | "isTestnet" | "nativeDecimals">> = {
  "ink-sepolia": {
    chainId: 763373,
    chainIdHex: "0xba5ed",
    chainName: "Ink Sepolia",
    nativeName: "Ether",
    nativeSymbol: "ETH",
    rpcUrl: "https://rpc-gel-sepolia.inkonchain.com",
    explorerUrl: "https://explorer-sepolia.inkonchain.com",
  },
  ink: {
    chainId: 57073,
    chainIdHex: "0xdef1",
    chainName: "Ink",
    nativeName: "Ether",
    nativeSymbol: "ETH",
    rpcUrl: "https://rpc-gel.inkonchain.com",
    explorerUrl: "https://explorer.inkonchain.com",
  },
  "elysium-testnet": {
    chainId: 99801,
    chainIdHex: "0x185d9",
    chainName: "Elysium Testnet",
    nativeName: "HYPE",
    nativeSymbol: "HYPE",
    rpcUrl: "https://testnet-rpc.elysium.kinetiq.xyz",
    explorerUrl: "https://testnet.elysium.kinetiq.xyz",
  },
  elysium: {
    chainId: 99901,
    chainIdHex: "0x1863d",
    chainName: "Elysium",
    nativeName: "HYPE",
    nativeSymbol: "HYPE",
    rpcUrl: "https://rpc.elysium.kinetiq.xyz",
    explorerUrl: "https://elysium.kinetiq.xyz/explorer",
  },
};

const DEFAULT_PROFILE = process.env.NEXT_PUBLIC_CHAIN_PROFILE || "ink-sepolia";
const PROFILE_FALLBACK = PROFILE_DEFAULTS[DEFAULT_PROFILE] ?? PROFILE_DEFAULTS["ink-sepolia"];
const DEFAULT_CHAIN_ID = Number(process.env.NEXT_PUBLIC_CHAIN_ID || PROFILE_FALLBACK.chainId);

/** Browser-bundle defaults. Live values come from /api/contracts. */
export const DEFAULT_CHAIN: Omit<ChainMeta, "contracts"> = {
  profile: DEFAULT_PROFILE,
  chainId: DEFAULT_CHAIN_ID,
  chainIdHex: (process.env.NEXT_PUBLIC_CHAIN_ID_HEX || PROFILE_FALLBACK.chainIdHex) as `0x${string}`,
  chainName: process.env.NEXT_PUBLIC_CHAIN_NAME || PROFILE_FALLBACK.chainName,
  nativeName: process.env.NEXT_PUBLIC_NATIVE_NAME || PROFILE_FALLBACK.nativeName,
  nativeSymbol: process.env.NEXT_PUBLIC_NATIVE_SYMBOL || PROFILE_FALLBACK.nativeSymbol,
  nativeDecimals: 18,
  rpcUrl: process.env.NEXT_PUBLIC_RPC_URL || PROFILE_FALLBACK.rpcUrl,
  explorerUrl: process.env.NEXT_PUBLIC_EXPLORER_URL || PROFILE_FALLBACK.explorerUrl,
  isTestnet: defaultIsTestnet(DEFAULT_PROFILE, DEFAULT_CHAIN_ID),
};

export const EMPTY_CONTRACTS: ContractBook = {
  bay: "0x0000000000000000000000000000000000000000",
  echoToken: "0x0000000000000000000000000000000000000000",
  echoNft: "0x0000000000000000000000000000000000000000",
  venue: "0x0000000000000000000000000000000000000000",
  distributor: "0x0000000000000000000000000000000000000000",
  router: "0x0000000000000000000000000000000000000000",
  oracle: "0x0000000000000000000000000000000000000000",
};

/** Public Elysium testnet addresses already deployed. Used only when that profile is active and no deployments file is present. */
export const ELYSIUM_TESTNET_CONTRACTS: ContractBook = {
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

export function explorerTx(hash: string, explorerUrl = DEFAULT_CHAIN.explorerUrl): string {
  return `${explorerUrl}/tx/${hash}`;
}

export function explorerAddress(address: string, explorerUrl = DEFAULT_CHAIN.explorerUrl): string {
  return `${explorerUrl}/address/${address}`;
}

export function nextTokenId(holder: string, lives: bigint): string {
  const base = BigInt(holder);
  if (lives === 0n) return holder.toLowerCase();
  const hex = (base | (lives << 160n)).toString(16);
  return `0x${hex.padStart(hex.length > 40 ? 64 : 40, "0")}`;
}

export function isZeroAddress(value: string): boolean {
  return /^0x0{40}$/i.test(value);
}
