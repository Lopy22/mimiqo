import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { formatBagAmount, formatTradeAmount } from "./amounts";
import { bookEthUsd, resolveEthUsd } from "./eth-usd";
import { normalizeMimiqId, type Book, type Scorecard } from "./present";
import { publicChain, resolveWebProfile } from "./profile";

export type { Book, EchoProfile, Entry, Kind, Position, Winner } from "./present";
export { entriesFor, echoesFor, findEcho, isAddress, kindLabel, markUrl, normalizeMimiqId, shortAddress } from "./present";

const ADA = "0x1111111111111111111111111111111111111111";
const BO = "0x2222222222222222222222222222222222222222";
const CID = "0x3333333333333333333333333333333333333333";
const DEE = "0x4444444444444444444444444444444444444444";
const WADA = "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
const WBO = "0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb";
const WCID = "0xcccccccccccccccccccccccccccccccccccccccc";
const WDEE = "0xdddddddddddddddddddddddddddddddddddddddd";

export const sampleBook: Book = {
  mode: "sample",
  chainId: 763373,
  chainName: "Ink Sepolia",
  nativeSymbol: "ETH",
  rpcUrl: "https://rpc-gel-sepolia.inkonchain.com",
  explorerUrl: "https://explorer-sepolia.inkonchain.com",
  dayLabel: "30 November 2026, UTC",
  winnerShareLabel: "20% of treasury fees",
  stats: { hypeCopied: 18.4, living: 8, fees: 6.2, block: null, latencyMs: null },
  echoes: [
    {
      holder: ADA,
      name: "Ada",
      echoWallet: "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa01",
      tokenId: ADA,
      alive: false,
      spawnedAt: "2026-10-02T11:00:00.000Z",
      hypeBalance: "0 HYPE",
      echoValueUsd: "$0.00",
      positions: [],
      dayPnlHype: "0 HYPE",
      tradeCount: 0,
      percentLabel: "0%",
      summary: "Dead. This mask stays dead. The wallet activated a new Mimiq after it held $50 again.",
    },
    {
      holder: ADA,
      name: "Ada",
      echoWallet: WADA,
      alive: true,
      spawnedAt: "2026-11-12T09:14:00.000Z",
      hypeBalance: "6.40 HYPE",
      echoValueUsd: "$128.00",
      positions: [
        { symbol: "KELP", amount: "1,240,000", valueHype: "3.10 HYPE" },
        { symbol: "MIMIQ", amount: "1.5", valueHype: "1.50 HYPE" },
      ],
      dayPnlHype: "4.20 HYPE",
      tradeCount: 3,
      percentLabel: "62%",
      tokenId: "0x0000000000000000000000011111111111111111111111111111111111111111",
      summary: "Alive. Copied three trades today and closed them in profit.",
    },
    {
      holder: BO,
      name: "Bo",
      echoWallet: WBO,
      alive: true,
      spawnedAt: "2026-11-18T16:02:00.000Z",
      hypeBalance: "2.10 HYPE",
      echoValueUsd: "$86.00",
      positions: [{ symbol: "DRIFT", amount: "880,000", valueHype: "1.40 HYPE" }],
      dayPnlHype: "4.20 HYPE",
      tradeCount: 2,
      percentLabel: "40%",
      summary: "Alive. Same profit as Ada today, on a smaller percent gain, so Ada ranks first.",
    },
    {
      holder: CID,
      name: "Cid",
      echoWallet: WCID,
      alive: true,
      spawnedAt: "2026-11-02T11:40:00.000Z",
      hypeBalance: "1.05 HYPE",
      echoValueUsd: "$54.00",
      positions: [{ symbol: "GLASS", amount: "90,000", valueHype: "0.40 HYPE" }],
      dayPnlHype: "1.10 HYPE",
      tradeCount: 1,
      percentLabel: "80%",
      summary: "Alive. A smaller profit than Ada and Bo, so third place even with a higher percent.",
    },
    {
      holder: DEE,
      name: "Dee",
      echoWallet: WDEE,
      alive: false,
      spawnedAt: "2026-11-20T08:05:00.000Z",
      hypeBalance: "0 HYPE",
      echoValueUsd: "$6.40",
      positions: [],
      dayPnlHype: "9.00 HYPE",
      tradeCount: 4,
      percentLabel: "120%",
      pendingFees: "0 HYPE",
      summary: "Dead. Dee sold $MIMIQ down under $10. The bag was sold, the HYPE was shared with the Mimiqs still alive, and a dead Mimiq cannot win the day.",
    },
    {
      holder: "0xa1b2c3d4e5f60718293a4b5c6d7e8f9012345678",
      name: "Nia",
      echoWallet: "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa01",
      alive: true,
      spawnedAt: "2026-11-08T04:12:00.000Z",
      hypeBalance: "8.10 HYPE",
      echoValueUsd: "$210.00",
      positions: [{ symbol: "KELP", amount: "2,100,000", valueHype: "4.80 HYPE" }],
      dayPnlHype: "8.40 HYPE",
      tradeCount: 6,
      percentLabel: "44%",
      summary: "Alive. The largest profit in the book today.",
    },
    {
      holder: "0xb2c3d4e5f60718293a4b5c6d7e8f901234567801",
      name: "Sol",
      echoWallet: "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa02",
      alive: true,
      spawnedAt: "2026-11-14T22:40:00.000Z",
      hypeBalance: "3.40 HYPE",
      echoValueUsd: "$96.00",
      positions: [{ symbol: "DRIFT", amount: "410,000", valueHype: "1.10 HYPE" }],
      dayPnlHype: "2.60 HYPE",
      tradeCount: 2,
      percentLabel: "28%",
      summary: "Alive. Two careful copies, both still open.",
    },
    {
      holder: "0xc3d4e5f60718293a4b5c6d7e8f90123456780102",
      name: "Ivo",
      echoWallet: "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa03",
      alive: true,
      spawnedAt: "2026-11-21T11:05:00.000Z",
      hypeBalance: "1.80 HYPE",
      echoValueUsd: "$70.00",
      positions: [{ symbol: "GLASS", amount: "60,000", valueHype: "0.30 HYPE" }],
      dayPnlHype: "0.50 HYPE",
      tradeCount: 1,
      percentLabel: "12%",
      summary: "Alive. One small copy, still above the floor.",
    },
    {
      holder: "0xd4e5f60718293a4b5c6d7e8f9012345678010203",
      name: "Rhee",
      echoWallet: "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa04",
      alive: true,
      spawnedAt: "2026-11-25T18:20:00.000Z",
      hypeBalance: "0.90 HYPE",
      echoValueUsd: "$58.00",
      positions: [],
      dayPnlHype: "0.15 HYPE",
      tradeCount: 1,
      percentLabel: "4%",
      summary: "Alive. Passed more tapes than they copied.",
    },
    {
      holder: "0xe5f60718293a4b5c6d7e8f901234567801020304",
      name: "Pax",
      echoWallet: "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa05",
      alive: true,
      spawnedAt: "2026-11-03T07:55:00.000Z",
      hypeBalance: "5.20 HYPE",
      echoValueUsd: "$140.00",
      positions: [{ symbol: "MIST", amount: "900,000", valueHype: "2.20 HYPE" }],
      dayPnlHype: "3.10 HYPE",
      tradeCount: 4,
      percentLabel: "36%",
      summary: "Alive. Four copies, the oldest desk still working.",
    },
  ],
  winners: [
    {
      rank: 1,
      holder: ADA,
      name: "Ada",
      echoWallet: WADA,
      dayPnlHype: "4.20 HYPE",
      dayPnlWei: "4200000000000000000",
      percentBps: 6200,
      percentLabel: "62%",
      tradeCount: 3,
      spawnedAt: 1762938840,
    },
    {
      rank: 2,
      holder: BO,
      name: "Bo",
      echoWallet: WBO,
      dayPnlHype: "4.20 HYPE",
      dayPnlWei: "4200000000000000000",
      percentBps: 4000,
      percentLabel: "40%",
      tradeCount: 2,
      spawnedAt: 1763481720,
    },
    {
      rank: 3,
      holder: CID,
      name: "Cid",
      echoWallet: WCID,
      dayPnlHype: "1.10 HYPE",
      dayPnlWei: "1100000000000000000",
      percentBps: 8000,
      percentLabel: "80%",
      tradeCount: 1,
      spawnedAt: 1762081200,
    },
  ],
  entries: [
    {
      id: "e1",
      at: "2026-11-30T00:12:04.000Z",
      holder: ADA,
      name: "Ada",
      echoWallet: WADA,
      kind: "claim",
      tokenSymbol: "HYPE",
      reason: "Claimed 1.80 HYPE of fee share into this Mimiq's wallet, ready for the next copy.",
      amount: "1.80 HYPE",
    },
    {
      id: "e2",
      at: "2026-11-30T00:18:22.000Z",
      holder: ADA,
      name: "Ada",
      echoWallet: WADA,
      kind: "copy_buy",
      tokenSymbol: "KELP",
      reason: "Copied the buy with 20% of this Mimiq's HYPE (1.2000 HYPE).",
      amount: "1.20 HYPE",
    },
    {
      id: "e3",
      at: "2026-11-30T00:19:01.000Z",
      holder: BO,
      name: "Bo",
      echoWallet: WBO,
      kind: "skip",
      tokenSymbol: "KELP",
      reason: "Skipped. This coin is only 42 seconds old, and Mimiqs wait 5 minutes.",
    },
    {
      id: "e4",
      at: "2026-11-30T00:41:16.000Z",
      holder: BO,
      name: "Bo",
      echoWallet: WBO,
      kind: "copy_buy",
      tokenSymbol: "KELP",
      reason: "Copied the buy, but capped it at 2% of the coin's liquidity (0.8000 HYPE).",
      amount: "0.80 HYPE",
    },
    {
      id: "e5",
      at: "2026-11-30T01:05:44.000Z",
      holder: CID,
      name: "Cid",
      echoWallet: WCID,
      kind: "skip",
      tokenSymbol: "NOVA",
      reason: "Skipped. The holder created this coin, and a Mimiq never buys a coin its holder created.",
    },
    {
      id: "e6",
      at: "2026-11-30T01:22:09.000Z",
      holder: ADA,
      name: "Ada",
      echoWallet: WADA,
      kind: "skip",
      tokenSymbol: "SNAP",
      reason: "Skipped. The buy fee is 30.00% and the pool's normal fee is 1.00%. That is an anti-snipe window.",
    },
    {
      id: "e7",
      at: "2026-11-30T02:14:33.000Z",
      holder: CID,
      name: "Cid",
      echoWallet: WCID,
      kind: "skip",
      tokenSymbol: "MIST",
      reason: "Skipped. The pool's HYPE liquidity is under the configured floor.",
    },
    {
      id: "e8",
      at: "2026-11-30T03:02:18.000Z",
      holder: BO,
      name: "Bo",
      echoWallet: WBO,
      kind: "skip",
      tokenSymbol: "DUST",
      reason: "Skipped. 20% of this Mimiq's HYPE is worth less than $1.",
    },
    {
      id: "e9",
      at: "2026-11-30T04:40:55.000Z",
      holder: ADA,
      name: "Ada",
      echoWallet: WADA,
      kind: "copy_buy",
      tokenSymbol: "MIMIQ",
      reason: "Copied the buy with 20% of this Mimiq's HYPE (0.9000 HYPE). Mimiqs copy $MIMIQ itself, the same as any other coin.",
      amount: "0.90 HYPE",
    },
    {
      id: "e10",
      at: "2026-11-30T06:11:27.000Z",
      holder: ADA,
      name: "Ada",
      echoWallet: WADA,
      kind: "copy_sell",
      tokenSymbol: "KELP",
      reason: "Copied the sale. The holder sold 25.00% of their bag, so this Mimiq sold the same share.",
      amount: "310,000 KELP",
    },
    {
      id: "e11",
      at: "2026-11-30T07:48:02.000Z",
      holder: CID,
      name: "Cid",
      echoWallet: WCID,
      kind: "copy_buy",
      tokenSymbol: "GLASS",
      reason: "Copied the buy with 20% of this Mimiq's HYPE (0.4000 HYPE).",
      amount: "0.40 HYPE",
    },
    {
      id: "e12",
      at: "2026-11-30T09:03:41.000Z",
      holder: DEE,
      name: "Dee",
      echoWallet: WDEE,
      kind: "hold",
      tokenSymbol: "MIMIQ",
      reason: "Left it alive. The price fell, but the holder did not sell or transfer. Price drops alone never kill a Mimiq.",
    },
    {
      id: "e13",
      at: "2026-11-30T11:26:18.000Z",
      holder: DEE,
      name: "Dee",
      echoWallet: WDEE,
      kind: "death",
      tokenSymbol: "MIMIQ",
      reason: "This Mimiq dies. The holder sold or transferred $MIMIQ and now holds less than $10. Positions were sold, then the HYPE was recycled to the Mimiqs still alive.",
      amount: "1.05 HYPE",
    },
    {
      id: "e14",
      at: "2026-11-30T11:26:19.000Z",
      holder: BO,
      name: "Bo",
      echoWallet: WBO,
      kind: "skip",
      tokenSymbol: "KELP",
      reason: "Skipped. This Mimiq already bought this coin once.",
    },
    {
      id: "e15",
      at: "2026-11-30T14:02:00.000Z",
      holder: "0x5555555555555555555555555555555555555555",
      name: "New wallet",
      echoWallet: "—",
      kind: "spawn",
      tokenSymbol: "MIMIQ",
      reason: "Activated a Mimiq on mimiqo.xyz. This wallet holds at least $50 of $MIMIQ and chose to put a Mimiq to work.",
    },
  ],
};

export function winnersToCsv(book: Book): string {
  const header = "rank,holder,echo_wallet,day_pnl_hype_wei,percent_gain_bps,trade_count,spawned_at";
  const lines = book.winners.map((row) =>
    [row.rank, row.holder, row.echoWallet, row.dayPnlWei, row.percentBps, row.tradeCount, row.spawnedAt].join(","),
  );
  return [header, ...lines].join("\n") + "\n";
}

function zeroScorecard(symbol: string): Scorecard {
  const zero = `0.0000 ${symbol}`;
  return {
    livingCount: 0,
    deadCount: 0,
    totalRecycledNative: 0,
    totalRecycledEth: 0,
    totalFeesCollected: 0,
    treasuryBalance: 0,
    livingFeePool: 0,
    totalLivingBalance: 0,
    avgLivingBalance: 0,
    recycledLabel: zero,
    feesLabel: zero,
    treasuryLabel: zero,
    livingPoolLabel: zero,
    avgLivingLabel: zero,
    totalLivingLabel: zero,
  };
}

function scorecardFromBook(book: Book, symbol: string): Scorecard {
  if (book.scorecard) return book.scorecard;
  const living = book.echoes.filter((echo) => echo.alive);
  const dead = book.echoes.filter((echo) => !echo.alive);
  const parseNative = (label: string | undefined) => {
    if (!label || /under|\$/i.test(label)) return 0;
    return Number(String(label).replace(/[^0-9.-]/g, "")) || 0;
  };
  const totalLiving = living.reduce((sum, echo) => sum + parseNative(echo.hypeBalance), 0);
  const recycled = book.entries
    .filter((entry) => entry.kind === "death")
    .reduce((sum, entry) => sum + parseNative(entry.amount), 0);
  const fees = book.stats?.fees ?? book.stats?.totalFeesCollected ?? 0;
  const treasury = book.stats?.treasuryBalance ?? fees / 2;
  const avg = living.length === 0 ? 0 : totalLiving / living.length;
  const fmt = (value: number) => {
    if (value > 0 && value < 0.01) return `${value.toFixed(6).replace(/0+$/, "").replace(/\.$/, "")} ${symbol}`;
    return `${value.toFixed(4)} ${symbol}`;
  };
  return {
    livingCount: living.length,
    deadCount: dead.length,
    totalRecycledNative: recycled,
    totalRecycledEth: recycled,
    totalFeesCollected: fees,
    treasuryBalance: treasury,
    livingFeePool: Math.max(0, fees - treasury),
    totalLivingBalance: totalLiving,
    avgLivingBalance: avg,
    recycledLabel: fmt(recycled),
    feesLabel: fmt(fees),
    treasuryLabel: fmt(treasury),
    livingPoolLabel: fmt(Math.max(0, fees - treasury)),
    avgLivingLabel: fmt(avg),
    totalLivingLabel: fmt(totalLiving),
  };
}

function withChain(book: Book): Book {
  const chain = publicChain(resolveWebProfile());
  const symbol = chain.nativeSymbol;
  const localized = JSON.parse(JSON.stringify(book).replaceAll("HYPE", symbol)) as Book;
  const next = {
    ...localized,
    chainId: chain.chainId,
    chainName: chain.chainName,
    nativeSymbol: symbol,
    nativeUsd: bookEthUsd(localized),
    ethUsd: bookEthUsd(localized),
    rpcUrl: chain.rpcUrl,
    explorerUrl: chain.explorerUrl,
  };
  const scorecard = next.mode === "live" && !next.scorecard && next.echoes.length === 0
    ? zeroScorecard(symbol)
    : scorecardFromBook(next, symbol);
  return {
    ...next,
    echoes: next.echoes.map((echo) => ({
      ...echo,
      holder: echo.holder.startsWith("0x") ? normalizeMimiqId(echo.holder) : echo.holder,
      tokenId: echo.tokenId ? normalizeMimiqId(echo.tokenId) : echo.tokenId,
      positions: echo.positions.map((position) => ({
        ...position,
        amount: formatBagAmount(position).replace(` ${position.symbol}`, ""),
      })),
    })),
    entries: next.entries.map((entry) => ({
      ...entry,
      amount: entry.amount ? formatTradeAmount(entry, symbol) : entry.amount,
    })),
    scorecard,
    stats: {
      ...next.stats,
      hypeCopied: next.stats?.hypeCopied ?? 0,
      living: scorecard.livingCount,
      fees: scorecard.totalFeesCollected,
      block: next.stats?.block ?? null,
      latencyMs: next.stats?.latencyMs ?? null,
      ...scorecard,
    },
  };
}

async function withEthUsd(book: Book): Promise<Book> {
  if ((book.nativeSymbol ?? "ETH") !== "ETH") return book;
  const ethUsd = await resolveEthUsd(book.ethUsd ?? book.nativeUsd);
  if (!ethUsd) return { ...book, ethUsd: undefined, nativeUsd: undefined };
  return { ...book, ethUsd, nativeUsd: ethUsd };
}

export async function attachEthUsd<T extends Record<string, unknown>>(payload: T): Promise<T & { ethUsd?: number; nativeUsd?: number }> {
  const symbol = typeof payload.nativeSymbol === "string" ? payload.nativeSymbol : "ETH";
  if (symbol !== "ETH") return payload;
  const existing = bookEthUsd(payload as { ethUsd?: number; nativeUsd?: number });
  const ethUsd = await resolveEthUsd(existing);
  if (!ethUsd) return payload;
  return { ...payload, ethUsd, nativeUsd: ethUsd };
}

async function fetchEngineBook(): Promise<Book | null> {
  const engine = process.env.ENGINE_URL ?? "http://127.0.0.1:8787";
  try {
    const response = await fetch(`${engine}/api/state`, { cache: "no-store" });
    if (!response.ok) return null;
    const parsed = (await response.json()) as Book & { connected?: boolean };
    if (parsed.connected === false) return null;
    if (!parsed || !Array.isArray(parsed.entries) || !Array.isArray(parsed.echoes)) return null;
    return withEthUsd(withChain({ ...parsed, mode: "live" }));
  } catch {
    return null;
  }
}

function isMainnetBook(): boolean {
  const chain = publicChain(resolveWebProfile());
  return !chain.isTestnet || chain.chainId === 57073 || chain.profile === "ink";
}

function unavailableBook(): Book {
  const chain = publicChain(resolveWebProfile());
  return {
    mode: "live",
    chainId: chain.chainId,
    chainName: chain.chainName,
    nativeSymbol: chain.nativeSymbol,
    rpcUrl: chain.rpcUrl,
    explorerUrl: chain.explorerUrl,
    dayLabel: "Book unavailable",
    winnerShareLabel: "20% of treasury fees",
    stats: { hypeCopied: 0, living: 0, fees: 0, block: null, latencyMs: null },
    echoes: [],
    entries: [],
    winners: [],
  };
}

function fallbackBook(): Book {
  return isMainnetBook() ? unavailableBook() : sampleBook;
}

export async function getBook(): Promise<Book> {
  const live = await fetchEngineBook();
  if (live) return live;
  const livePath = path.join(process.cwd(), "data", "live.json");
  if (existsSync(livePath)) {
    try {
      const parsed = JSON.parse(readFileSync(livePath, "utf8")) as Book;
      if (parsed && Array.isArray(parsed.entries) && Array.isArray(parsed.echoes)) {
        const chain = publicChain(resolveWebProfile());
        if (isMainnetBook() && parsed.chainId !== chain.chainId) {
          return withEthUsd(withChain(unavailableBook()));
        }
        return withEthUsd(withChain({ ...parsed, mode: "live" }));
      }
    } catch {
      return withEthUsd(withChain(fallbackBook()));
    }
  }
  return withEthUsd(withChain(fallbackBook()));
}


