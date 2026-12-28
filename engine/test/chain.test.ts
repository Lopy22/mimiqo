import { afterEach, describe, expect, it } from "vitest";
import {
  assertLiveChain,
  assertProfileRunnable,
  minBuyUsdWad,
  minLiquidityWei,
  profileById,
  resolveProfile,
} from "../src/chain.js";
import { engineDefaults } from "../src/config.js";
import { decideBuy } from "../src/decisions.js";
import { sizeBuy } from "../src/sizing.js";
import type { BuyContext } from "../src/types.js";

const WAD = 10n ** 18n;

afterEach(() => {
  delete process.env.CHAIN_PROFILE;
  delete process.env.CHAIN_ID;
  delete process.env.ALLOW_MAINNET;
});

function buy(overrides: Partial<BuyContext> = {}): BuyContext {
  return {
    echoAlive: true,
    holder: "0xAda",
    token: "0xCoin",
    creator: "0xDeployer",
    coinAgeSec: 600,
    minCoinAgeSec: 300,
    liquidityHype: 10n ** 15n,
    minLiquidityHype: 5n * 10n ** 14n,
    buyFeeBps: 100,
    normalFeeBps: 100,
    alreadyCopied: false,
    echoHypeBalance: 10n ** 15n,
    copyBps: 2_000n,
    hypeUsdWad: 3_000n * WAD,
    minBuyUsdWad: 5n * 10n ** 16n,
    maxLiquidityBps: 200n,
    nativeSymbol: "ETH",
    ...overrides,
  };
}

describe("chain profiles", () => {
  it("loads ink-sepolia and elysium-testnet", () => {
    const ink = profileById("ink-sepolia");
    expect(ink.chainId).toBe(763373);
    expect(ink.chainIdHex).toBe("0xba5ed");
    expect(ink.nativeSymbol).toBe("ETH");
    expect(ink.rpcUrl).toBe("https://rpc-gel-sepolia.inkonchain.com");
    expect(ink.weth).toBe("0x4200000000000000000000000000000000000006");
    expect(ink.deploymentsFile).toBe("deployments/763373.json");
    const mainnet = profileById("ink");
    expect(mainnet.chainId).toBe(57073);
    expect(mainnet.rpcUrl).toBe("https://rpc-gel.inkonchain.com");
    expect(mainnet.explorerUrl).toBe("https://explorer.inkonchain.com");
    expect(mainnet.weth).toBe("0x4200000000000000000000000000000000000006");
    expect(ink.stateFile).toBe("engine/data/state-763373.json");

    const elysium = profileById("elysium-testnet");
    expect(elysium.chainId).toBe(99801);
    expect(elysium.nativeSymbol).toBe("HYPE");
    expect(elysium.deploymentsFile).toBe("deployments/99801.json");
    expect(elysium.stateFile).toBe("engine/data/state-99801.json");
  });

  it("selects a profile from CHAIN_PROFILE or CHAIN_ID", () => {
    process.env.CHAIN_PROFILE = "elysium-testnet";
    expect(resolveProfile().id).toBe("elysium-testnet");
    delete process.env.CHAIN_PROFILE;
    process.env.CHAIN_ID = "763373";
    expect(resolveProfile().id).toBe("ink-sepolia");
  });

  it("refuses a live RPC chain that does not match the profile", () => {
    const ink = profileById("ink-sepolia");
    expect(() => assertLiveChain(99801, ink)).toThrow(/does not match/);
    expect(() => assertLiveChain(763373, ink)).not.toThrow();
  });

  it("blocks mainnet unless ALLOW_MAINNET=1 and a mainnet profile is selected", () => {
    const ink = profileById("ink");
    expect(() => assertProfileRunnable(ink)).toThrow(/ALLOW_MAINNET/);
    expect(() => assertLiveChain(57073, ink)).toThrow(/mainnet|ALLOW_MAINNET/);
    process.env.ALLOW_MAINNET = "1";
    expect(() => assertProfileRunnable(ink)).not.toThrow();
    expect(() => assertLiveChain(57073, ink)).not.toThrow();
    expect(() => assertLiveChain(763373, ink)).toThrow(/does not match/);
  });
});

describe("ink sepolia scaled economics", () => {
  it("keeps the 0.001 ETH practice pool above the 0.0005 ETH floor", () => {
    const ink = profileById("ink-sepolia");
    const seed = BigInt(ink.seedNativeWei);
    const floor = minLiquidityWei(ink, {});
    expect(seed).toBe(10n ** 15n);
    expect(floor).toBe(5n * 10n ** 14n);
    expect(seed > floor).toBe(true);
    expect(BigInt(ink.gasCushionWei)).toBe(3n * 10n ** 15n);
    expect(seed * 5n + BigInt(ink.gasCushionWei)).toBe(8n * 10n ** 15n);
    expect(engineDefaults(ink).minLiquidityHype).toBe(floor);
    expect(engineDefaults(ink).nativeSymbol).toBe("ETH");
    expect(minBuyUsdWad(ink, {})).toBe(5n * 10n ** 16n);
  });

  it("prices $50 activation, $10 death, and a practice copy at the $3,000 ETH price", () => {
    const ethUsd = 3_000n * WAD;
    const mintNative = (50n * WAD * WAD) / ethUsd;
    const deathNative = (10n * WAD * WAD) / ethUsd;
    const minCopyNative = (5n * 10n ** 16n * WAD) / ethUsd;
    expect(mintNative).toBe((50n * WAD) / 3_000n);
    expect(deathNative).toBe((10n * WAD) / 3_000n);
    expect(minCopyNative).toBe((5n * 10n ** 16n) / 3_000n);

    const sized = sizeBuy({
      echoHypeBalance: 10n ** 15n,
      copyBps: 2_000n,
      hypeUsdWad: ethUsd,
      minBuyUsdWad: 5n * 10n ** 16n,
      liquidityHype: 10n ** 15n,
      maxLiquidityBps: 200n,
      nativeSymbol: "ETH",
    });
    expect(sized.ok).toBe(true);
    if (sized.ok) {
      expect(sized.amount).toBe(2n * 10n ** 13n);
      expect(sized.capped).toBe(true);
      expect(sized.reason).toContain("ETH");
      expect(sized.reason).not.toContain("HYPE");
    }
  });

  it("does not skip a 0.001 ETH pool for the liquidity floor, and still copies a small practice buy", () => {
    const decision = decideBuy(buy());
    expect(decision.kind).toBe("copy_buy");
    expect(decision.code).not.toBe("liquidity_below_floor");
    expect(decision.amountHype).toBe(2n * 10n ** 13n);
  });

  it("still refuses a $1 minimum against a 0.001 ETH pool, which is why Ink Sepolia uses the $0.05 practice minimum", () => {
    const decision = decideBuy(buy({ minBuyUsdWad: WAD, echoHypeBalance: 2n * 10n ** 15n }));
    expect(decision.kind).toBe("skip");
    expect(decision.code).toBe("liquidity_cap_below_min");
  });

  it("keeps Elysium testnet on the 1 HYPE floor and $20 practice price", () => {
    const elysium = profileById("elysium-testnet");
    expect(BigInt(elysium.seedNativeWei)).toBe(2n * 10n ** 17n);
    expect(minLiquidityWei(elysium, {})).toBe(WAD);
    expect(elysium.nativeUsd).toBe(20);
  });
});
