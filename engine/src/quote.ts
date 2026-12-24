import { encodeFunctionData, decodeFunctionResult, type Address, type PublicClient } from "viem";

/** Hookit $MIMQ swap fee: 1% base + 4% hook tax. */
export const HOOKIT_SWAP_FEE_BPS = 500n;
export const DEFAULT_SLIPPAGE_BPS = 100n;
export const DEFAULT_IMPACT_BPS = 200n;

const hookitQuoteAbi = [
  {
    type: "function",
    name: "quoteExactIn",
    stateMutability: "nonpayable",
    inputs: [
      { name: "currencyIn", type: "address" },
      { name: "currencyOut", type: "address" },
      { name: "amountIn", type: "uint256" },
      {
        name: "hops",
        type: "tuple[]",
        components: [
          { name: "factory", type: "address" },
          { name: "id", type: "uint256" },
          { name: "market", type: "uint8" },
          { name: "sqrtPriceLimitX96", type: "uint160" },
        ],
      },
      { name: "hint", type: "address" },
      { name: "deadline", type: "uint256" },
    ],
    outputs: [{ type: "uint256" }],
  },
] as const;

export function applyQuoteGuards(
  quoted: bigint,
  opts: { slippageBps?: bigint; feeBps?: bigint; impactBps?: bigint; feeAlreadyInQuote?: boolean } = {},
): bigint {
  if (quoted <= 0n) return 0n;
  const slippage = opts.slippageBps ?? DEFAULT_SLIPPAGE_BPS;
  const fee = opts.feeAlreadyInQuote ? 0n : (opts.feeBps ?? HOOKIT_SWAP_FEE_BPS);
  const impact = opts.impactBps ?? DEFAULT_IMPACT_BPS;
  const cut = slippage + fee + impact;
  if (cut >= 10_000n) return 1n;
  const minOut = (quoted * (10_000n - cut)) / 10_000n;
  return minOut === 0n ? 1n : minOut;
}

export async function quoteHookitExactIn(
  client: Pick<PublicClient, "call">,
  input: {
    router: Address;
    currencyIn: Address;
    currencyOut: Address;
    amountIn: bigint;
    factory: Address;
    launchId: bigint;
    market?: number;
    hint: Address;
  },
): Promise<bigint | null> {
  try {
    const data = encodeFunctionData({
      abi: hookitQuoteAbi,
      functionName: "quoteExactIn",
      args: [
        input.currencyIn,
        input.currencyOut,
        input.amountIn,
        [{ factory: input.factory, id: input.launchId, market: input.market ?? 0, sqrtPriceLimitX96: 0n }],
        input.hint,
        BigInt(Math.floor(Date.now() / 1000) + 180),
      ],
    });
    const result = await client.call({ to: input.router, data });
    if (!result.data) return null;
    return decodeFunctionResult({ abi: hookitQuoteAbi, functionName: "quoteExactIn", data: result.data });
  } catch {
    return null;
  }
}

export async function minOutForTrade(input: {
  side: "buy" | "sell";
  amountIn: bigint;
  routerQuote: bigint;
  hookitQuote?: bigint | null;
  mainnet: boolean;
}): Promise<bigint> {
  if (input.hookitQuote && input.hookitQuote > 0n) {
    return applyQuoteGuards(input.hookitQuote, { feeAlreadyInQuote: true });
  }
  if (input.mainnet) {
    return applyQuoteGuards(input.routerQuote, { feeAlreadyInQuote: false });
  }
  return applyQuoteGuards(input.routerQuote, { feeBps: 0n, impactBps: 0n, feeAlreadyInQuote: true });
}
