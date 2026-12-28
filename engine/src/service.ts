import {
  createPublicClient,
  createWalletClient,
  decodeEventLog,
  encodeFunctionData,
  http,
  parseAbiItem,
  type Address as ViemAddress,
  type PublicClient,
  type WalletClient,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { assertLiveChain, claimDustWei, gasWeiPerAction, resolveProfile, rpcUrlFor } from "./chain.js";
import { engineDefaults } from "./config.js";
import type { Addresses } from "./addresses.js";
import { applyStep, type Address, type EngineState, type PlannedAction } from "./loop.js";
import { tradesInRange } from "./observations.js";
import { refreshHookitFees } from "./hookit-fees.js";
import { saveState } from "./store.js";
import { lookupHookitLaunch, minOutForTrade, quoteHookitExactIn } from "./quote.js";
import { shouldRefreshCheckpoint } from "./price-refresh.js";

/** The public testnet RPC rate-limits bursts. Retry with backoff instead of dropping a copy. */
const RPC_RETRY = { retryCount: Number(process.env.RPC_RETRY_COUNT ?? 8), retryDelay: Number(process.env.RPC_RETRY_DELAY_MS ?? 500) };
const MAX_ACTION_ATTEMPTS = 5;

type RetryItem = { action: PlannedAction; attempts: number };

function encodeAction(action: PlannedAction): unknown {
  return JSON.parse(JSON.stringify(action, (_k, v) => (typeof v === "bigint" ? `${v}n` : v)));
}

function decodeAction(raw: unknown): PlannedAction {
  return JSON.parse(JSON.stringify(raw), (_k, v) => (typeof v === "string" && /^\d+n$/.test(v) ? BigInt(v.slice(0, -1)) : v)) as PlannedAction;
}

const spawnedEvent = parseAbiItem("event Spawned(address indexed holder, uint256 indexed tokenId, address indexed wallet, uint256 valueUsd)");
const killedEvent = parseAbiItem("event Killed(address indexed holder, address indexed wallet, uint256 hypeSwept, string reason)");
const feesEvent = parseAbiItem("event FeesDeposited(uint256 total, uint256 toEchoes, uint256 toTreasury, uint256 liveCount)");
const swapEvent = parseAbiItem("event Swap(address indexed sender, address indexed token, bool isBuy, uint256 amountIn, uint256 amountOut, uint256 feeBps)");
const transferEvent = parseAbiItem("event Transfer(address indexed from, address indexed to, uint256 value)");

const bayAbi = [
  { type: "function", name: "kill", stateMutability: "nonpayable", inputs: [{ name: "holder", type: "address" }, { name: "reason", type: "string" }], outputs: [{ type: "uint256" }] },
  { type: "function", name: "holderValueUsd", stateMutability: "view", inputs: [{ name: "holder", type: "address" }], outputs: [{ type: "uint256" }] },
  { type: "function", name: "setOperator", stateMutability: "nonpayable", inputs: [{ name: "nextOperator", type: "address" }], outputs: [] },
] as const;

const walletAbi = [
  { type: "function", name: "execute", stateMutability: "nonpayable", inputs: [{ name: "target", type: "address" }, { name: "value", type: "uint256" }, { name: "data", type: "bytes" }], outputs: [{ type: "bytes" }] },
  { type: "function", name: "approveToken", stateMutability: "nonpayable", inputs: [{ name: "token", type: "address" }, { name: "spender", type: "address" }, { name: "amount", type: "uint256" }], outputs: [] },
] as const;

const routerAbi = [
  { type: "function", name: "buy", stateMutability: "payable", inputs: [{ name: "token", type: "address" }, { name: "amountIn", type: "uint256" }, { name: "minOut", type: "uint256" }], outputs: [{ type: "uint256" }] },
  { type: "function", name: "sell", stateMutability: "nonpayable", inputs: [{ name: "token", type: "address" }, { name: "amountIn", type: "uint256" }, { name: "minOut", type: "uint256" }], outputs: [{ type: "uint256" }] },
  { type: "function", name: "quoteBuy", stateMutability: "view", inputs: [{ name: "token", type: "address" }, { name: "amountIn", type: "uint256" }], outputs: [{ type: "uint256" }] },
  { type: "function", name: "quoteSell", stateMutability: "view", inputs: [{ name: "token", type: "address" }, { name: "amountIn", type: "uint256" }], outputs: [{ type: "uint256" }] },
] as const;

const venueAbi = [
  { type: "function", name: "creatorOf", stateMutability: "view", inputs: [{ name: "token", type: "address" }], outputs: [{ type: "address" }] },
  { type: "function", name: "createdAt", stateMutability: "view", inputs: [{ name: "token", type: "address" }], outputs: [{ type: "uint256" }] },
  { type: "function", name: "liquidityHype", stateMutability: "view", inputs: [{ name: "token", type: "address" }], outputs: [{ type: "uint256" }] },
  { type: "function", name: "buyFeeBps", stateMutability: "view", inputs: [{ name: "token", type: "address" }], outputs: [{ type: "uint256" }] },
  { type: "function", name: "normalFeeBps", stateMutability: "view", inputs: [{ name: "token", type: "address" }], outputs: [{ type: "uint256" }] },
  { type: "function", name: "pools", stateMutability: "view", inputs: [{ name: "token", type: "address" }], outputs: [
    { name: "creator", type: "address" },
    { name: "createdAt", type: "uint256" },
    { name: "normalFeeBps", type: "uint256" },
    { name: "buyFeeBps", type: "uint256" },
    { name: "hypeReserve", type: "uint256" },
    { name: "tokenReserve", type: "uint256" },
    { name: "exists", type: "bool" },
  ] },
  { type: "function", name: "mintMeme", stateMutability: "nonpayable", inputs: [{ name: "token", type: "address" }, { name: "to", type: "address" }, { name: "amount", type: "uint256" }], outputs: [] },
  { type: "function", name: "addLiquidity", stateMutability: "payable", inputs: [{ name: "token", type: "address" }, { name: "tokenAmount", type: "uint256" }], outputs: [] },
  { type: "function", name: "spotPriceHype", stateMutability: "view", inputs: [{ name: "token", type: "address" }], outputs: [{ type: "uint256" }] },
] as const;

const distAbi = [
  { type: "function", name: "claim", stateMutability: "nonpayable", inputs: [{ name: "holder", type: "address" }], outputs: [{ type: "uint256" }] },
  { type: "function", name: "payWinners", stateMutability: "nonpayable", inputs: [{ name: "holders", type: "address[]" }], outputs: [] },
  { type: "function", name: "pending", stateMutability: "view", inputs: [{ name: "holder", type: "address" }], outputs: [{ type: "uint256" }] },
  { type: "function", name: "treasuryBalance", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "echoLiability", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "liveCount", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
] as const;

const erc20Abi = [
  { type: "function", name: "balanceOf", stateMutability: "view", inputs: [{ name: "account", type: "address" }], outputs: [{ type: "uint256" }] },
  { type: "function", name: "symbol", stateMutability: "view", inputs: [], outputs: [{ type: "string" }] },
  { type: "function", name: "approve", stateMutability: "nonpayable", inputs: [{ name: "spender", type: "address" }, { name: "amount", type: "uint256" }], outputs: [{ type: "bool" }] },
] as const;

const refreshBayAbi = [
  { type: "function", name: "checkpointPrice", stateMutability: "nonpayable", inputs: [], outputs: [] },
] as const;
const refreshSpotAbi = [
  { type: "function", name: "refresh", stateMutability: "nonpayable", inputs: [], outputs: [] },
  { type: "function", name: "updatedAt", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
] as const;

/** Refresh Bay's price checkpoint, and a fallback SpotPriceOracle, before the 1 hour expiry. */
export async function refreshPrices(input: { client: PublicClient; wallet: WalletClient; addresses: Addresses }): Promise<void> {
  const account = input.wallet.account;
  if (!account) return;
  const hash = await input.wallet.writeContract({
    account,
    chain: input.wallet.chain,
    address: input.addresses.bay,
    abi: refreshBayAbi,
    functionName: "checkpointPrice",
  });
  const receipt = await input.client.waitForTransactionReceipt({ hash, timeout: 90_000 });
  if (receipt.status !== "success") throw new Error(`checkpoint refresh failed in ${hash}`);
  if (!input.addresses.oracle) return;
  try {
    await input.client.readContract({ address: input.addresses.oracle, abi: refreshSpotAbi, functionName: "updatedAt" });
  } catch {
    return;
  }
  const refreshHash = await input.wallet.writeContract({
    account,
    chain: input.wallet.chain,
    address: input.addresses.oracle,
    abi: refreshSpotAbi,
    functionName: "refresh",
  });
  const refreshReceipt = await input.client.waitForTransactionReceipt({ hash: refreshHash, timeout: 90_000 });
  if (refreshReceipt.status !== "success") throw new Error(`oracle refresh failed in ${refreshHash}`);
}

export function walletFromEnv(): WalletClient | null {
  const key = process.env.OPERATOR_PRIVATE_KEY;
  if (!key) return null;
  const account = privateKeyToAccount(normalizeKey(key));
  const profile = resolveProfile();
  return createWalletClient({ account, transport: http(rpcUrlFor(profile), RPC_RETRY) });
}

export function normalizeKey(key: string): `0x${string}` {
  const trimmed = key.trim();
  return (trimmed.startsWith("0x") ? trimmed : `0x${trimmed}`) as `0x${string}`;
}

export async function runTick(input: {
  client: PublicClient;
  wallet: WalletClient | null;
  execute: boolean;
  addresses: Addresses;
  state: EngineState;
  file: string;
  span?: bigint;
}): Promise<{ state: EngineState; actions: PlannedAction[]; sent: number }> {
  const profile = resolveProfile();
  const echoTokenLower = input.addresses.echoToken.toLowerCase();
  const chainId = await input.client.getChainId();
  assertLiveChain(chainId, profile);
  const head = await input.client.getBlockNumber();
  const span = input.span ?? 200n;
  let cursor = BigInt(input.state.cursor || "0");
  if (cursor === 0n) cursor = input.addresses.startBlock ?? head;
  if (cursor > head) return { state: input.state, actions: [], sent: 0 };
  const to = cursor + span > head ? head : cursor + span;
  const from = cursor + 1n > to ? to : cursor + 1n;

  const logs = await input.client.getLogs({
    address: [input.addresses.bay, input.addresses.venue, input.addresses.distributor, input.addresses.echoToken],
    fromBlock: from,
    toBlock: to,
  });

  const spawned: { holder: Address; wallet: Address; at: number; tokenId?: string }[] = [];
  const killed: Address[] = [];
  let feesDeposited = 0n;
  let recycledSwept = 0n;
  const swaps: { token: string; tx: string }[] = [];
  const transfers: { token: string; from: string; to: string; amount: bigint; tx: string }[] = [];

  for (const log of logs) {
    const decoded = decodeAny(log);
    if (!decoded) continue;
    if (decoded.eventName === "Spawned") {
      spawned.push({
        holder: String(decoded.args.holder).toLowerCase() as Address,
        wallet: String(decoded.args.wallet).toLowerCase() as Address,
        tokenId: decoded.args.tokenId === undefined ? undefined : `0x${BigInt(decoded.args.tokenId).toString(16).padStart(40, "0")}`,
        at: Number((await input.client.getBlock({ blockNumber: log.blockNumber })).timestamp),
      });
    } else if (decoded.eventName === "Killed") {
      killed.push(String(decoded.args.holder).toLowerCase() as Address);
      recycledSwept += BigInt(decoded.args.hypeSwept ?? 0);
    } else if (decoded.eventName === "FeesDeposited") {
      feesDeposited += BigInt(decoded.args.total);
    } else if (decoded.eventName === "Swap") {
      swaps.push({ token: String(decoded.args.token).toLowerCase(), tx: log.transactionHash ?? "" });
    } else if (decoded.eventName === "Transfer") {
      transfers.push({
        token: log.address.toLowerCase(),
        from: String(decoded.args.from).toLowerCase(),
        to: String(decoded.args.to).toLowerCase(),
        amount: BigInt(decoded.args.value),
        tx: log.transactionHash ?? "",
      });
    }
  }

  const swapTokens = [...new Set(swaps.map((swap) => swap.token))];
  const swapLogs = [...swaps];
  const watchTokens = new Set(swapTokens);
  if (resolveProfile().chainId === 57073) {
    for (const token of input.addresses.supportedTokens) watchTokens.add(token.toLowerCase());
  }
  for (const token of watchTokens) {
    if (token.toLowerCase() === echoTokenLower && swapTokens.includes(token)) continue;
    if (token.toLowerCase() === echoTokenLower) continue;
    const tokenLogs = await input.client.getLogs({ address: token as ViemAddress, event: transferEvent, fromBlock: from, toBlock: to });
    for (const log of tokenLogs) {
      transfers.push({
        token,
        from: log.args.from!.toLowerCase(),
        to: log.args.to!.toLowerCase(),
        amount: log.args.value!,
        tx: log.transactionHash ?? "",
      });
    }
  }
  if (resolveProfile().chainId === 57073) {
    const venues = new Set(
      [input.addresses.router, input.addresses.venue, input.addresses.hookitRouter, input.addresses.poolManager]
        .filter(Boolean)
        .map((item) => String(item).toLowerCase()),
    );
    for (const transfer of transfers) {
      if (venues.has(transfer.from) || venues.has(transfer.to)) {
        swapTokens.push(transfer.token);
        swapLogs.push({ token: transfer.token, tx: transfer.tx });
      }
    }
  }
  const uniqueSwapTokens = [...new Set(swapTokens)];

  // Only wallets that already activated, or that just emitted Spawned, are watched.
  // A plain $MIMQ transfer never creates a Mimiq. Passive buyers, snipers, and bots stay untracked.
  const holders = new Set<string>([
    ...input.state.echoes.filter((echo) => echo.alive).map((echo) => echo.holder),
    ...spawned.map((born) => born.holder),
  ]);

  // Holder balances now, per traded coin, so a sell is sized against the holder's own bag
  // (before = now + sold). The old code used the Mimiq's position here by mistake.
  const holderBalances = new Map<string, bigint>();
  for (const holder of holders) {
    for (const token of uniqueSwapTokens) {
      if (token.toLowerCase() === echoTokenLower) continue;
      const touched = transfers.some((t) => t.token === token && (t.from === holder || t.to === holder));
      if (!touched) continue;
      const bal = await input.client.readContract({ address: token as ViemAddress, abi: erc20Abi, functionName: "balanceOf", args: [holder as ViemAddress] });
      holderBalances.set(`${holder}:${token}`, bal);
    }
  }

  // Mimiq positions come from the chain, not from local quotes (quotes are deferred to the router).
  for (const echo of input.state.echoes) {
    if (!echo.alive) continue;
    echo.positionHype = echo.positionHype ?? {};
    const tokens = new Set<string>([...Object.keys(echo.positions), ...echo.copied, ...uniqueSwapTokens.filter((t) => t.toLowerCase() !== echoTokenLower)]);
    for (const token of tokens) {
      const bal = await input.client.readContract({ address: token as ViemAddress, abi: erc20Abi, functionName: "balanceOf", args: [echo.wallet as ViemAddress] });
      echo.positions[token] = bal.toString();
      let valueHype = 0n;
      if (bal > 0n) {
        try {
          const spot = await input.client.readContract({
            address: input.addresses.venue,
            abi: venueAbi,
            functionName: "spotPriceHype",
            args: [token as ViemAddress],
          });
          valueHype = (bal * spot) / 10n ** 18n;
        } catch {
          valueHype = 0n;
        }
      }
      echo.positionHype[token] = valueHype.toString();
    }
  }

  const trades = tradesInRange({
    transfers,
    swaps: swapLogs,
    holders: [...holders],
    router: input.addresses.hookitRouter || input.addresses.router,
    venue: input.addresses.venue,
    venues: [input.addresses.router, input.addresses.hookitRouter, input.addresses.poolManager].filter(Boolean) as string[],
    balanceOf: (holder, token) => {
      const echo = input.state.echoes.find((item) => item.holder === holder.toLowerCase() && item.alive)
        ?? input.state.echoes.find((item) => item.holder === holder.toLowerCase());
      if (token.toLowerCase() === echoTokenLower) return echo?.echoBalance ?? 0n;
      return holderBalances.get(`${holder.toLowerCase()}:${token.toLowerCase()}`) ?? 0n;
    },
  }).map((trade) => ({ ...trade, at: Math.floor(Date.now() / 1000) }));

  const markets: Record<string, { token: Address; symbol: string; creator: Address; createdAt: number; liquidityHype: bigint; buyFeeBps: number; normalFeeBps: number }> = {};
  for (const token of new Set([...uniqueSwapTokens, input.addresses.echoToken])) {
    try {
      const [creator, createdAt, liquidity, buyFee, normalFee, symbol] = await Promise.all([
        input.client.readContract({ address: input.addresses.venue, abi: venueAbi, functionName: "creatorOf", args: [token as ViemAddress] }),
        input.client.readContract({ address: input.addresses.venue, abi: venueAbi, functionName: "createdAt", args: [token as ViemAddress] }),
        input.client.readContract({ address: input.addresses.venue, abi: venueAbi, functionName: "liquidityHype", args: [token as ViemAddress] }),
        input.client.readContract({ address: input.addresses.venue, abi: venueAbi, functionName: "buyFeeBps", args: [token as ViemAddress] }),
        input.client.readContract({ address: input.addresses.venue, abi: venueAbi, functionName: "normalFeeBps", args: [token as ViemAddress] }),
        input.client.readContract({ address: token as ViemAddress, abi: erc20Abi, functionName: "symbol" }).catch(() => "TOKEN"),
      ]);
      markets[token] = {
        token: token as Address,
        symbol: String(symbol),
        creator: String(creator).toLowerCase() as Address,
        createdAt: Number(createdAt),
        liquidityHype: liquidity,
        buyFeeBps: Number(buyFee),
        normalFeeBps: Number(normalFee),
      };
    } catch {
      /* token is not listed */
    }
  }

  const echoMoves = [];
  for (const holder of holders) {
    if (holder === "0x0000000000000000000000000000000000000000") continue;
    const balance = await input.client.readContract({
      address: input.addresses.echoToken,
      abi: erc20Abi,
      functionName: "balanceOf",
      args: [holder as ViemAddress],
    });
    const echo = input.state.echoes.find((item) => item.holder === holder && item.alive)
      ?? input.state.echoes.find((item) => item.holder === holder);
    const balanceChanged = echo !== undefined && echo.echoBalance !== balance;
    const stuckZero = Boolean(echo?.alive && balance === 0n);
    if (!balanceChanged && !stuckZero) continue;
    const value = await input.client.readContract({
      address: input.addresses.bay,
      abi: bayAbi,
      functionName: "holderValueUsd",
      args: [holder as ViemAddress],
    });
    echoMoves.push({
      id: `move-${holder}-${to}`,
      holder: holder as Address,
      balanceBefore: echo && echo.echoBalance > 0n ? echo.echoBalance : 1n,
      balanceAfter: balance,
      valueUsdAfter: value,
    });
  }

  const priceChecks = [];
  for (const holder of holders) {
    if (holder === "0x0000000000000000000000000000000000000000") continue;
    const [balance, value] = await Promise.all([
      input.client.readContract({ address: input.addresses.echoToken, abi: erc20Abi, functionName: "balanceOf", args: [holder as ViemAddress] }),
      input.client.readContract({ address: input.addresses.bay, abi: bayAbi, functionName: "holderValueUsd", args: [holder as ViemAddress] }),
    ]);
    const echo = input.state.echoes.find((item) => item.holder === holder && item.alive)
      ?? input.state.echoes.find((item) => item.holder === holder);
    const moved = echoMoves.some((move) => move.holder === holder);
    if (echo?.alive && !moved) {
      priceChecks.push({ holder: holder as Address, balance, valueUsd: value });
    }
    if (echo) {
      if (!moved) echo.echoBalance = balance;
      echo.echoValueUsd = value.toString();
    }
  }

  const hypeUsd = input.addresses.oracle
    ? await input.client.readContract({
        address: input.addresses.oracle,
        abi: [{ type: "function", name: "hypePriceUsd", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] }] as const,
        functionName: "hypePriceUsd",
      })
    : engineDefaults(profile).minBuyUsdWad * BigInt(profile.nativeUsd);

  for (const echo of input.state.echoes) {
    if (!echo.alive) continue;
    echo.hypeBalance = await input.client.getBalance({ address: echo.wallet });
    try {
      echo.pendingFees = (
        await input.client.readContract({
          address: input.addresses.distributor,
          abi: distAbi,
          functionName: "pending",
          args: [echo.holder as ViemAddress],
        })
      ).toString();
    } catch {
      echo.pendingFees = echo.pendingFees ?? "0";
    }
  }

  const stepped = applyStep(input.state, {
    now: Math.floor(Date.now() / 1000),
    block: to,
    spawned,
    killed,
    trades,
    echoMoves,
    priceChecks,
    markets,
    hypeUsdWad: hypeUsd,
    quoteBuy: () => 0n,
    quoteSell: () => 0n,
    feesDeposited,
    gasPerAction: await estimateGasPerAction(input.client, profile),
    deferQuotes: true,
    config: {
      minLiquidityHype: engineDefaults(profile).minLiquidityHype,
      nativeSymbol: profile.nativeSymbol,
      claimDustWei: claimDustWei(profile),
    },
  });

  const kept: PlannedAction[] = [];
  for (const action of stepped.actions) {
    if (action.type === "copy_buy") {
      const quoted = await input.client.readContract({
        address: input.addresses.router,
        abi: routerAbi,
        functionName: "quoteBuy",
        args: [action.token, action.hypeIn],
      });
      if (quoted === 0n) continue;
      action.minOut = await guardedMinOut(input.client, input.addresses, "buy", action.token, action.hypeIn, quoted);
    }
    if (action.type === "copy_sell") {
      const quoted = await input.client.readContract({
        address: input.addresses.router,
        abi: routerAbi,
        functionName: "quoteSell",
        args: [action.token, action.tokenIn],
      });
      if (quoted === 0n) continue;
      action.minOut = await guardedMinOut(input.client, input.addresses, "sell", action.token, action.tokenIn, quoted);
    }
    kept.push(action);
  }
  stepped.actions = kept;

  stepped.state.cursor = to.toString();
  for (const echo of stepped.state.echoes) {
    if (!echo.alive) continue;
    const [balance, value] = await Promise.all([
      input.client.readContract({
        address: input.addresses.echoToken,
        abi: erc20Abi,
        functionName: "balanceOf",
        args: [echo.holder as ViemAddress],
      }),
      input.client.readContract({
        address: input.addresses.bay,
        abi: bayAbi,
        functionName: "holderValueUsd",
        args: [echo.holder as ViemAddress],
      }),
    ]);
    echo.echoBalance = balance;
    echo.echoValueUsd = value.toString();
  }
  stepped.state.recycled = (BigInt(stepped.state.recycled ?? "0") + recycledSwept).toString();
  try {
    const [treasury, liability] = await Promise.all([
      input.client.readContract({ address: input.addresses.distributor, abi: distAbi, functionName: "treasuryBalance" }),
      input.client.readContract({ address: input.addresses.distributor, abi: distAbi, functionName: "echoLiability" }),
    ]);
    stepped.state.treasuryBalance = treasury.toString();
    stepped.state.echoLiability = liability.toString();
  } catch {
    stepped.state.treasuryBalance = stepped.state.treasuryBalance ?? "0";
    stepped.state.echoLiability = stepped.state.echoLiability ?? "0";
  }
  let sent = 0;
  if (input.execute && input.wallet) {
    // Actions that failed to send in an earlier tick (for example an RPC rate limit) go first.
    const queued: RetryItem[] = ((stepped.state as EngineState & { retry?: { action: unknown; attempts: number }[] }).retry ?? []).map((item) => ({
      action: decodeAction(item.action),
      attempts: item.attempts,
    }));
    const work: RetryItem[] = [...queued, ...stepped.actions.map((action) => ({ action, attempts: 0 }))];
    const retry: RetryItem[] = [];
    const failedHolders = new Set<string>();
    for (const item of work) {
      const action = item.action;
      const owner = "holder" in action ? action.holder : "";
      if (owner && failedHolders.has(owner)) {
        console.error(`Action ${action.type} for ${owner} queued: an earlier action for this Mimiq failed in this tick.`);
        retry.push(item);
        continue;
      }
      let hash: `0x${string}` | undefined;
      try {
        if (item.attempts > 0) await requote(input.client, input.addresses, action);
        hash = await sendAction(input.wallet, input.addresses, action);
        // Wait for each receipt. A sell needs its approve mined first, and nonces must not collide.
        const receipt = await input.client.waitForTransactionReceipt({ hash, timeout: 90_000 });
        if (receipt.status !== "success") throw new Error(`reverted in tx ${hash}`);
        console.log(`Sent ${action.type}${"holder" in action ? ` for ${action.holder}` : ""}: ${hash} (block ${receipt.blockNumber})${item.attempts > 0 ? ` after ${item.attempts} retr${item.attempts === 1 ? "y" : "ies"}` : ""}`);
        attachTx(stepped.state, action, hash);
        sent += 1;
      } catch (error) {
        if (owner) failedHolders.add(owner);
        // Only retry when nothing reached the chain. If a hash exists, retrying could double a trade.
        if (!hash && item.attempts + 1 < MAX_ACTION_ATTEMPTS) {
          retry.push({ action, attempts: item.attempts + 1 });
          console.error(`Action ${action.type} will be retried next tick (attempt ${item.attempts + 1}).`);
        }
        console.error(`Action ${action.type} failed: ${error instanceof Error ? error.message : "unknown"}`);
      }
    }
    (stepped.state as EngineState & { retry?: unknown[] }).retry = retry.map((item) => ({ action: encodeAction(item.action), attempts: item.attempts }));
  }
  await refreshHookitFees({ client: input.client, state: stepped.state, oracle: input.addresses.oracle });
  await saveState(input.file, stepped.state);
  return { state: stepped.state, actions: stepped.actions, sent };
}

/** Refresh minOut before a retried trade, so a stale floor does not revert it. */
async function requote(client: PublicClient, addresses: Addresses, action: PlannedAction) {
  if (action.type === "copy_buy") {
    const quoted = await client.readContract({ address: addresses.router, abi: routerAbi, functionName: "quoteBuy", args: [action.token, action.hypeIn] });
    action.minOut = await guardedMinOut(client, addresses, "buy", action.token, action.hypeIn, quoted);
  } else if (action.type === "copy_sell") {
    const quoted = await client.readContract({ address: addresses.router, abi: routerAbi, functionName: "quoteSell", args: [action.token, action.tokenIn] });
    action.minOut = await guardedMinOut(client, addresses, "sell", action.token, action.tokenIn, quoted);
  }
}

async function guardedMinOut(
  client: PublicClient,
  addresses: Addresses,
  side: "buy" | "sell",
  token: `0x${string}`,
  amountIn: bigint,
  routerQuote: bigint,
): Promise<bigint> {
  const profile = resolveProfile();
  let hookitQuote: bigint | null = null;
  if (profile.chainId === 57073 && addresses.hookitRouter) {
    const factory = (profile.launch?.hookitFactory || "") as `0x${string}`;
    if (factory.startsWith("0x")) {
      const launch = await lookupHookitLaunch(client, { factory, token, venue: addresses.venue });
      if (launch) {
        hookitQuote = await quoteHookitExactIn(client, {
          router: addresses.hookitRouter,
          currencyIn: side === "buy" ? "0x0000000000000000000000000000000000000000" : token,
          currencyOut: side === "buy" ? token : "0x0000000000000000000000000000000000000000",
          amountIn,
          factory,
          launchId: launch.launchId,
          market: launch.market,
          hint: addresses.router,
        });
      }
    }
  }
  return minOutForTrade({ side, amountIn, routerQuote, hookitQuote, mainnet: profile.chainId === 57073 });
}

function attachTx(state: EngineState, action: PlannedAction, hash: string) {
  if (action.type === "approve" || action.type === "pay_winners") return;
  const kind = action.type === "claim" || action.type === "kill" ? "death" : action.type;
  const event = state.events.find((item) => !item.tx && item.kind === kind && item.holder === action.holder);
  if (event) event.tx = hash;
}

async function sendAction(wallet: WalletClient, addresses: Addresses, action: PlannedAction): Promise<`0x${string}`> {
  const account = wallet.account;
  if (!account) throw new Error("operator account missing");
  const profile = resolveProfile();
  const chainId = await wallet.getChainId?.();
  if (chainId) assertLiveChain(chainId, profile);
  const base = { account, chain: wallet.chain };
  if (action.type === "copy_buy") {
    const data = encodeFunctionData({ abi: routerAbi, functionName: "buy", args: [action.token, action.hypeIn, action.minOut] });
    return wallet.writeContract({ ...base, address: action.wallet, abi: walletAbi, functionName: "execute", args: [addresses.router, action.hypeIn, data] });
  }
  if (action.type === "approve") {
    return wallet.writeContract({ ...base, address: action.wallet, abi: walletAbi, functionName: "approveToken", args: [action.token, addresses.router, action.amount] });
  }
  if (action.type === "copy_sell") {
    const data = encodeFunctionData({ abi: routerAbi, functionName: "sell", args: [action.token, action.tokenIn, action.minOut] });
    return wallet.writeContract({ ...base, address: action.wallet, abi: walletAbi, functionName: "execute", args: [addresses.router, 0n, data] });
  }
  if (action.type === "claim") {
    return wallet.writeContract({ ...base, address: addresses.distributor, abi: distAbi, functionName: "claim", args: [action.holder] });
  }
  if (action.type === "kill") {
    return wallet.writeContract({ ...base, address: addresses.bay, abi: bayAbi, functionName: "kill", args: [action.holder, action.reason] });
  }
  return wallet.writeContract({ ...base, address: addresses.distributor, abi: distAbi, functionName: "payWinners", args: [action.holders] });
}

function decodeAny(log: { address: ViemAddress; topics: [] | [signature: `0x${string}`, ...`0x${string}`[]]; data: `0x${string}` }) {
  const events = [spawnedEvent, killedEvent, feesEvent, swapEvent, transferEvent];
  for (const item of events) {
    try {
      return decodeEventLog({ abi: [item], data: log.data, topics: log.topics });
    } catch {
      /* try the next signature */
    }
  }
  return null;
}

export function publicClient(rpcUrl: string): PublicClient {
  return createPublicClient({ transport: http(rpcUrl, RPC_RETRY) });
}

async function estimateGasPerAction(client: PublicClient, profile: ReturnType<typeof resolveProfile>): Promise<bigint> {
  if (process.env.GAS_WEI_PER_ACTION) return BigInt(process.env.GAS_WEI_PER_ACTION);
  const fallback = gasWeiPerAction(profile);
  try {
    const price = await client.getGasPrice();
    const live = price * 350_000n;
    return live > 0n ? live : fallback;
  } catch {
    return fallback;
  }
}
