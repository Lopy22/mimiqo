import { describe, expect, it } from "vitest";
import { INK_CHAIN_ID, INK_SEPOLIA_CHAIN_ID, MAINNET_CHAIN_ID } from "../src/config.js";
import { assertLiveChain, profileById } from "../src/chain.js";
import { decideBuy, decideSell, decideSpawn } from "../src/decisions.js";
import { decideDeath } from "../src/death.js";
import { detectHolderTrades, traderIsRouter } from "../src/detect.js";
import { emptyLedger, gateAction, noteFees, trySpendGas } from "../src/gas.js";
import { getLogsChunked, isLogCapError } from "../src/logs.js";
import { sizeBuy, sizeSell } from "../src/sizing.js";
import type { BuyContext } from "../src/types.js";
import { buildHookClaim, buildKeeperClaim, MAINNET_REFERENCES } from "../src/venues.js";
import { dayTradingPnl, rankWinners, utcDayStart, winnersToCsv, type Candidate } from "../src/winners.js";

const WAD = 10n ** 18n;
const HYPE = WAD;
const USD20 = 20n * WAD;

function buy(overrides: Partial<BuyContext> = {}): BuyContext {
  return {
    echoAlive: true,
    holder: "0xAda",
    token: "0xCoin",
    creator: "0xDeployer",
    coinAgeSec: 600,
    minCoinAgeSec: 300,
    liquidityHype: 100n * HYPE,
    minLiquidityHype: HYPE,
    buyFeeBps: 100,
    normalFeeBps: 100,
    alreadyCopied: false,
    echoHypeBalance: 1n * HYPE,
    copyBps: 2_000n,
    hypeUsdWad: USD20,
    minBuyUsdWad: WAD,
    maxLiquidityBps: 200n,
    ...overrides,
  };
}

describe("buy sizing", () => {
  it("uses 20% of the Mimiq HYPE when that is at least $1", () => {
    const sized = sizeBuy({
      echoHypeBalance: 1n * HYPE,
      copyBps: 2_000n,
      hypeUsdWad: USD20,
      minBuyUsdWad: WAD,
      liquidityHype: 100n * HYPE,
      maxLiquidityBps: 200n,
    });
    expect(sized.ok).toBe(true);
    if (sized.ok) {
      expect(sized.amount).toBe(HYPE / 5n);
      expect(sized.capped).toBe(false);
      expect(sized.reason).toBe("Copied the buy with 20% of this Mimiq's HYPE (0.2000 HYPE).");
    }
  });

  it("skips when 20% is worth under $1 and does not top the order up", () => {
    const sized = sizeBuy({
      echoHypeBalance: (1n * HYPE) / 10n,
      copyBps: 2_000n,
      hypeUsdWad: USD20,
      minBuyUsdWad: WAD,
      liquidityHype: 100n * HYPE,
      maxLiquidityBps: 200n,
    });
    expect(sized.ok).toBe(false);
    if (!sized.ok) {
      expect(sized.code).toBe("below_min_notional");
      expect(sized.reason).toBe("Skipped. 20% of this Mimiq's HYPE is worth less than $1.");
    }
  });

  it("caps a buy at 2% of pool liquidity when that is still at least $1", () => {
    const sized = sizeBuy({
      echoHypeBalance: 10n * HYPE,
      copyBps: 2_000n,
      hypeUsdWad: USD20,
      minBuyUsdWad: WAD,
      liquidityHype: 50n * HYPE,
      maxLiquidityBps: 200n,
    });
    expect(sized.ok).toBe(true);
    if (sized.ok) {
      expect(sized.amount).toBe(1n * HYPE);
      expect(sized.capped).toBe(true);
      expect(sized.reason).toContain("capped it at 2%");
    }
  });

  it("skips when the 2% cap itself is under $1", () => {
    const sized = sizeBuy({
      echoHypeBalance: 10n * HYPE,
      copyBps: 2_000n,
      hypeUsdWad: USD20,
      minBuyUsdWad: WAD,
      liquidityHype: 1n * HYPE,
      maxLiquidityBps: 200n,
    });
    expect(sized.ok).toBe(false);
    if (!sized.ok) expect(sized.code).toBe("liquidity_cap_below_min");
  });
});

describe("sell sizing", () => {
  it("sells the same share of the Mimiq bag", () => {
    const sized = sizeSell(1_000n, 250n, 80n);
    expect(sized.amount).toBe(20n);
    expect(sized.shareBps).toBe(2_500n);
  });

  it("sells the whole bag when the holder sells out", () => {
    expect(sizeSell(40n, 40n, 7n).amount).toBe(7n);
  });

  it("rounds a dust sale to zero", () => {
    expect(sizeSell(10_000n, 1n, 10n).amount).toBe(0n);
  });
});

describe("buy guardrails", () => {
  it("copies a clean buy, including a buy of $MIMQ itself", () => {
    const decision = decideBuy(buy({ token: "0xECHO", tokenIsEcho: true }));
    expect(decision.kind).toBe("copy_buy");
    expect(decision.amountHype).toBe(HYPE / 5n);
  });

  it("never buys a coin the holder created, even if the coin is also too young", () => {
    const decision = decideBuy(buy({ creator: "0xada", coinAgeSec: 10 }));
    expect(decision.code).toBe("owner_created_coin");
    expect(decision.reason).toContain("never buys a coin its holder created");
  });

  it("skips coins younger than 5 minutes and allows one that is exactly 5 minutes old", () => {
    expect(decideBuy(buy({ coinAgeSec: 299 })).code).toBe("coin_too_young");
    expect(decideBuy(buy({ coinAgeSec: 300 })).kind).toBe("copy_buy");
  });

  it("skips pools under the liquidity floor and allows a pool sitting on the floor", () => {
    const floor = 10n * HYPE;
    expect(decideBuy(buy({ minLiquidityHype: floor, liquidityHype: floor - 1n })).code).toBe("liquidity_below_floor");
    expect(decideBuy(buy({ minLiquidityHype: floor, liquidityHype: floor })).kind).toBe("copy_buy");
  });

  it("skips a buy fee above the pool's normal fee and allows an equal fee", () => {
    const hot = decideBuy(buy({ buyFeeBps: 500, normalFeeBps: 100 }));
    expect(hot.code).toBe("buy_fee_above_normal");
    expect(hot.reason).toContain("anti-snipe");
    expect(decideBuy(buy({ buyFeeBps: 100, normalFeeBps: 100 })).kind).toBe("copy_buy");
  });

  it("buys each coin only once per Mimiq", () => {
    expect(decideBuy(buy({ alreadyCopied: true })).code).toBe("already_copied");
  });

  it("does not copy buys for a dead Mimiq", () => {
    expect(decideBuy(buy({ echoAlive: false })).code).toBe("echo_not_alive");
  });
});

describe("sell decisions", () => {
  it("copies the proportional sale", () => {
    const decision = decideSell({ echoAlive: true, ownerBalanceBefore: 1_000n, ownerSold: 250n, echoPosition: 80n });
    expect(decision.kind).toBe("copy_sell");
    expect(decision.amountTokens).toBe(20n);
    expect(decision.reason).toContain("25.00%");
  });

  it("skips when the Mimiq does not hold the coin", () => {
    const decision = decideSell({ echoAlive: true, ownerBalanceBefore: 100n, ownerSold: 10n, echoPosition: 0n });
    expect(decision.code).toBe("no_position");
  });

  it("skips a sale that rounds to zero", () => {
    const decision = decideSell({ echoAlive: true, ownerBalanceBefore: 10_000n, ownerSold: 1n, echoPosition: 10n });
    expect(decision.code).toBe("zero_share");
  });

  it("still copies a sale of a coin the holder created, if the Mimiq holds it", () => {
    const decision = decideSell({ echoAlive: true, ownerBalanceBefore: 10n, ownerSold: 10n, echoPosition: 4n });
    expect(decision.kind).toBe("copy_sell");
    expect(decision.amountTokens).toBe(4n);
  });
});

describe("spawn and death", () => {
  it("spawns at exactly $50 and not a wei under", () => {
    expect(decideSpawn({ everSpawned: false, alive: false, valueUsdWad: 50n * WAD, mintUsdWad: 50n * WAD }).kind).toBe(
      "spawn",
    );
    expect(decideSpawn({ everSpawned: false, alive: false, valueUsdWad: 50n * WAD - 1n, mintUsdWad: 50n * WAD }).code).toBe(
      "below_mint",
    );
  });

  it("will not mint a second Mimiq while one is still alive", () => {
    expect(decideSpawn({ everSpawned: true, alive: true, valueUsdWad: 100n * WAD, mintUsdWad: 50n * WAD }).code).toBe(
      "already_alive",
    );
  });

  it("mints a fresh Mimiq after the last one died, once the wallet holds $50 again", () => {
    const decision = decideSpawn({ everSpawned: true, alive: false, valueUsdWad: 100n * WAD, mintUsdWad: 50n * WAD });
    expect(decision.kind).toBe("spawn");
    expect(decision.code).toBe("spawn_next");
    expect(decideSpawn({ everSpawned: true, alive: false, valueUsdWad: 49n * WAD, mintUsdWad: 50n * WAD }).code).toBe(
      "below_mint",
    );
  });

  it("kills only after a sale or transfer that leaves the holder under $10", () => {
    const dead = decideDeath({
      balanceBefore: 10n * HYPE,
      balanceAfter: 1n * HYPE,
      valueUsdAfter: 9n * WAD,
      deathUsdWad: 10n * WAD,
    });
    expect(dead.kind).toBe("death");
    expect(dead.reason).toContain("less than $10");
  });

  it("does not kill on a price drop when the holder did not move tokens", () => {
    const held = decideDeath({
      balanceBefore: 1n * HYPE,
      balanceAfter: 1n * HYPE,
      valueUsdAfter: 4n * WAD,
      deathUsdWad: 10n * WAD,
    });
    expect(held.kind).toBe("hold");
    expect(held.code).toBe("price_only");
  });

  it("stays alive at exactly $10 and when the holder received tokens", () => {
    expect(
      decideDeath({
        balanceBefore: 10n * HYPE,
        balanceAfter: 5n * HYPE,
        valueUsdAfter: 10n * WAD,
        deathUsdWad: 10n * WAD,
      }).code,
    ).toBe("still_above");
    expect(
      decideDeath({
        balanceBefore: 1n * HYPE,
        balanceAfter: 2n * HYPE,
        valueUsdAfter: 1n * WAD,
        deathUsdWad: 10n * WAD,
      }).code,
    ).toBe("balance_up");
  });
});

describe("gas budget", () => {
  it("allows spend up to 5% of fees and refuses the next wei", () => {
    let ledger = noteFees(emptyLedger(), 1_000n);
    const first = trySpendGas(ledger, 50n, 500n);
    expect(first.ok).toBe(true);
    expect(first.ledger.spent).toBe(50n);
    const second = trySpendGas(first.ledger, 1n, 500n);
    expect(second.ok).toBe(false);
    expect(second.ledger.spent).toBe(50n);
    expect(second.reason).toContain("5% of fees");
  });

  it("refuses gas when no fees have been collected", () => {
    expect(trySpendGas(emptyLedger(), 1n).ok).toBe(false);
  });

  it("turns a copy into a skip instead of spending past the cap", () => {
    const ledger = noteFees(emptyLedger(), 100n);
    const gated = gateAction(
      { kind: "copy_buy", code: "copy_buy", reason: "Copied the buy.", amountHype: 1n },
      ledger,
      6n,
      500n,
    );
    expect(gated.decision.code).toBe("gas_budget_exceeded");
    expect(gated.ledger.spent).toBe(0n);
  });

  it("does not charge gas for an off-chain skip", () => {
    const ledger = noteFees(emptyLedger(), 1_000n);
    const gated = gateAction({ kind: "skip", code: "coin_too_young", reason: "Skipped." }, ledger, 10n);
    expect(gated.ledger.spent).toBe(0n);
  });
});

describe("trade detection", () => {
  const holder = "0x0000000000000000000000000000000000000Ada";
  const router = "0x00000000000000000000000000000000000000R1";
  const venue = "0x00000000000000000000000000000000000000EE";
  const coin = "0x000000000000000000000000000000000000C01n";
  const echo = "0x000000000000000000000000000000000000EC40";

  it("sees a buy when the holder calls the router", () => {
    const trades = detectHolderTrades({
      txFrom: holder,
      router,
      venue,
      swapTokens: [coin],
      tracked: [holder],
      transfers: [{ token: coin, from: venue, to: holder, amount: 10n }],
    });
    expect(trades).toEqual([{ holder: holder.toLowerCase(), token: coin.toLowerCase(), side: "buy", amount: 10n }]);
  });

  it("sees a sell from the holder's transfer into the router", () => {
    const trades = detectHolderTrades({
      txFrom: holder,
      router,
      venue,
      swapTokens: [coin],
      tracked: [holder],
      transfers: [{ token: coin, from: holder, to: router, amount: 4n }],
    });
    expect(trades[0]?.side).toBe("sell");
    expect(trades[0]?.amount).toBe(4n);
  });

  it("attributes a v4 swap to the holder, not the router that sent the transaction", () => {
    expect(traderIsRouter(router, router)).toBe(true);
    const trades = detectHolderTrades({
      txFrom: router,
      router,
      venue,
      swapTokens: [coin],
      tracked: [holder],
      transfers: [{ token: coin, from: venue, to: holder, amount: 8n }],
    });
    expect(trades[0]?.holder).toBe(holder.toLowerCase());
    expect(trades[0]?.side).toBe("buy");
  });

  it("ignores a plain transfer that is not part of a swap", () => {
    const trades = detectHolderTrades({
      txFrom: holder,
      router,
      venue,
      swapTokens: [],
      tracked: [holder],
      transfers: [{ token: coin, from: holder, to: "0x00000000000000000000000000000000000000F1", amount: 3n }],
    });
    expect(trades).toEqual([]);
  });

  it("copies detection of $MIMQ the same way as any other coin", () => {
    const trades = detectHolderTrades({
      txFrom: holder,
      router,
      venue,
      swapTokens: [echo],
      tracked: [holder],
      transfers: [{ token: echo, from: venue, to: holder, amount: 2n }],
    });
    expect(trades[0]?.token).toBe(echo.toLowerCase());
    expect(trades[0]?.side).toBe("buy");
  });
});

describe("log paging", () => {
  it("splits a range the node says is capped", async () => {
    const logs = await getLogsChunked(async (from, to) => {
      if (to - from > 0) return { logs: [], capped: true };
      return { logs: [{ block: from }], capped: false };
    }, 1, 4);
    expect(logs).toHaveLength(4);
    expect(logs.map((row) => (row as { block: number }).block).sort()).toEqual([1, 2, 3, 4]);
  });

  it("recognises the public getLogs cap error", () => {
    expect(isLogCapError(new Error("query returned more than 10000 results"))).toBe(true);
    expect(isLogCapError("execution reverted")).toBe(false);
  });
});

describe("daily winners", () => {
  const rows: Candidate[] = [
    { holder: "0xA", echoWallet: "0xWa", alive: true, pnl: 100n, percentBps: 1_000n, tradeCount: 2, spawnedAt: 10 },
    { holder: "0xB", echoWallet: "0xWb", alive: true, pnl: 100n, percentBps: 2_000n, tradeCount: 2, spawnedAt: 50 },
    { holder: "0xC", echoWallet: "0xWc", alive: true, pnl: 90n, percentBps: 9_000n, tradeCount: 4, spawnedAt: 1 },
    { holder: "0xD", echoWallet: "0xWd", alive: true, pnl: 100n, percentBps: 2_000n, tradeCount: 1, spawnedAt: 40 },
    { holder: "0xE", echoWallet: "0xWe", alive: false, pnl: 1_000n, percentBps: 9_000n, tradeCount: 5, spawnedAt: 1 },
    { holder: "0xF", echoWallet: "0xWf", alive: true, pnl: 0n, percentBps: 0n, tradeCount: 3, spawnedAt: 1 },
    { holder: "0xG", echoWallet: "0xWg", alive: true, pnl: 50n, percentBps: 100n, tradeCount: 0, spawnedAt: 1 },
    { holder: "0xH", echoWallet: "0xWh", alive: true, pnl: -1n, percentBps: 0n, tradeCount: 2, spawnedAt: 1 },
  ];

  it("ranks by profit, then percent gain, then older Mimiq, and keeps three", () => {
    expect(rankWinners(rows).map((row) => row.holder)).toEqual(["0xD", "0xB", "0xA"]);
  });

  it("drops the dead, the flat, and anyone who did not trade", () => {
    const eligible = rankWinners(rows).map((row) => row.holder);
    expect(eligible).not.toContain("0xE");
    expect(eligible).not.toContain("0xF");
    expect(eligible).not.toContain("0xG");
    expect(eligible).not.toContain("0xH");
  });

  it("writes a CSV with a header", () => {
    const csv = winnersToCsv(rankWinners(rows));
    expect(csv.startsWith("rank,holder,echo_wallet,day_pnl_hype_wei,percent_gain_bps,trade_count,spawned_at\n")).toBe(
      true,
    );
    expect(csv).toContain("1,0xD,0xWd,100,2000,1,40\n");
  });

  it("counts realized profit on a sale and unrealized profit on a bag bought today", () => {
    const day = utcDayStart(Date.UTC(2026, 10, 30) / 1000);
    const bought = dayTradingPnl({
      holder: "0xAda",
      dayStart: day,
      dayEnd: day + 86_400,
      markHypePerToken: () => 2n * WAD,
      fills: [
        { holder: "0xAda", token: "0xCoin", side: "buy", hype: 10n * HYPE, tokens: 10n * WAD, ts: day + 10 },
      ],
    });
    expect(bought.tradeCount).toBe(1);
    expect(bought.pnl).toBe(10n * HYPE);

    const sold = dayTradingPnl({
      holder: "0xAda",
      dayStart: day,
      dayEnd: day + 86_400,
      markHypePerToken: () => 0n,
      fills: [
        { holder: "0xAda", token: "0xCoin", side: "buy", hype: 10n * HYPE, tokens: 10n * WAD, ts: day - 50 },
        { holder: "0xAda", token: "0xCoin", side: "sell", hype: 16n * HYPE, tokens: 10n * WAD, ts: day + 20 },
      ],
    });
    expect(sold.pnl).toBe(6n * HYPE);
    expect(sold.percentBps).toBe(6_000n);
  });
});

describe("chain guard and Montra adapter", () => {
  it("refuses mainnet and any chain that does not match the selected profile", () => {
    const inkSepolia = profileById("ink-sepolia");
    expect(() => assertLiveChain(MAINNET_CHAIN_ID, inkSepolia)).toThrow(/99901|mainnet/i);
    expect(() => assertLiveChain(INK_CHAIN_ID, inkSepolia)).toThrow(/57073|mainnet/i);
    expect(() => assertLiveChain(1, inkSepolia)).toThrow(/does not match/);
    expect(() => assertLiveChain(INK_SEPOLIA_CHAIN_ID, inkSepolia)).not.toThrow();
  });

  it("builds a keeper claim against the testnet adapter and refuses the mainnet hook", () => {
    const poolId = `0x${"11".repeat(32)}` as const;
    const adapter = "0x00000000000000000000000000000000000000a1" as const;
    const plan = buildKeeperClaim({ chainId: INK_SEPOLIA_CHAIN_ID, adapter, poolId });
    expect(plan.to).toBe(adapter);
    expect(plan.value).toBe(0n);
    expect(plan.data.startsWith("0x")).toBe(true);
    expect(plan.data.toLowerCase()).toContain(poolId.slice(2).toLowerCase());

    expect(() => buildKeeperClaim({ chainId: MAINNET_CHAIN_ID, adapter, poolId })).toThrow(/99901|mainnet|does not match/i);
    expect(() =>
      buildHookClaim({
        chainId: INK_SEPOLIA_CHAIN_ID,
        hook: MAINNET_REFERENCES.launchHook as `0x${string}`,
        poolId,
        distributor: "0x00000000000000000000000000000000000000d1",
      }),
    ).toThrow(/mainnet Montra/);
  });
});
