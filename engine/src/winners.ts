const WAD = 10n ** 18n;

export type Candidate = {
  holder: string;
  echoWallet: string;
  alive: boolean;
  pnl: bigint;
  percentBps: bigint;
  tradeCount: number;
  spawnedAt: number;
};

export type Fill = {
  holder: string;
  token: string;
  side: "buy" | "sell";
  /** HYPE spent on a buy, or HYPE received on a sell. */
  hype: bigint;
  tokens: bigint;
  ts: number;
};

/**
 * Top 3 living Mimiqs that traded today and finished in profit.
 * Higher HYPE profit wins. A tie goes to the higher percent gain, then to the older Mimiq.
 */
export function rankWinners(candidates: Candidate[]): Candidate[] {
  return candidates
    .filter((c) => c.alive && c.pnl > 0n && c.tradeCount >= 1)
    .sort((a, b) => {
      if (a.pnl !== b.pnl) return a.pnl > b.pnl ? -1 : 1;
      if (a.percentBps !== b.percentBps) return a.percentBps > b.percentBps ? -1 : 1;
      if (a.spawnedAt !== b.spawnedAt) return a.spawnedAt - b.spawnedAt;
      return a.holder.localeCompare(b.holder);
    })
    .slice(0, 3);
}

export function winnersToCsv(ranked: Candidate[]): string {
  const header = "rank,holder,echo_wallet,day_pnl_hype_wei,percent_gain_bps,trade_count,spawned_at";
  const lines = ranked.map((row, index) =>
    [index + 1, row.holder, row.echoWallet, row.pnl.toString(), row.percentBps.toString(), row.tradeCount, row.spawnedAt].join(
      ",",
    ),
  );
  return [header, ...lines].join("\n") + "\n";
}

type Lot = { tokens: bigint; cost: bigint; boughtToday: bigint; costToday: bigint };

/**
 * One Mimiq's trading profit for a UTC day, in HYPE wei.
 * Sells realize profit against average cost. Tokens bought that day and still held
 * are marked at `markHypePerToken` (HYPE wei per 1e18 tokens). Fee distributions are not profit.
 * Percent gain uses HYPE spent on buys that day, or the cost closed by sells if the day had no buys.
 */
export function dayTradingPnl(input: {
  holder: string;
  fills: Fill[];
  dayStart: number;
  dayEnd: number;
  markHypePerToken: (token: string) => bigint;
}): { pnl: bigint; percentBps: bigint; tradeCount: number; spent: bigint } {
  const lots = new Map<string, Lot>();
  let realized = 0n;
  let spentToday = 0n;
  let costRelievedToday = 0n;
  let tradeCount = 0;

  const fills = input.fills
    .filter((fill) => fill.holder.toLowerCase() === input.holder.toLowerCase() && fill.ts < input.dayEnd)
    .sort((a, b) => a.ts - b.ts);

  for (const fill of fills) {
    const inDay = fill.ts >= input.dayStart;
    const lot = lots.get(fill.token) ?? { tokens: 0n, cost: 0n, boughtToday: 0n, costToday: 0n };
    if (inDay) tradeCount += 1;

    if (fill.side === "buy") {
      lot.tokens += fill.tokens;
      lot.cost += fill.hype;
      if (inDay) {
        lot.boughtToday += fill.tokens;
        lot.costToday += fill.hype;
        spentToday += fill.hype;
      }
    } else if (lot.tokens > 0n && fill.tokens > 0n) {
      const sold = fill.tokens > lot.tokens ? lot.tokens : fill.tokens;
      const costRelieved = (lot.cost * sold) / lot.tokens;
      const proceeds = fill.tokens === sold ? fill.hype : (fill.hype * sold) / fill.tokens;
      if (inDay) {
        realized += proceeds - costRelieved;
        costRelievedToday += costRelieved;
      }
      if (lot.boughtToday > 0n) {
        const fromToday = sold > lot.boughtToday ? lot.boughtToday : sold;
        const todayCost = (lot.costToday * fromToday) / lot.boughtToday;
        lot.boughtToday -= fromToday;
        lot.costToday -= todayCost;
      }
      lot.tokens -= sold;
      lot.cost -= costRelieved;
      if (lot.tokens === 0n) lot.cost = 0n;
    }
    lots.set(fill.token, lot);
  }

  let unrealized = 0n;
  for (const [token, lot] of lots) {
    if (lot.boughtToday === 0n) continue;
    const value = (lot.boughtToday * input.markHypePerToken(token)) / WAD;
    unrealized += value - lot.costToday;
  }

  const pnl = realized + unrealized;
  const basis = spentToday > 0n ? spentToday : costRelievedToday;
  const percentBps = basis === 0n ? 0n : (pnl * 10_000n) / basis;
  return { pnl, percentBps, tradeCount, spent: spentToday };
}

/** 00:00 UTC of the calendar day that contains `tsSec`. */
export function utcDayStart(tsSec: number): number {
  const date = new Date(tsSec * 1000);
  return Math.floor(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) / 1000);
}
