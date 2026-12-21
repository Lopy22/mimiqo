import { afterEach, describe, expect, it } from "vitest";
import {
  assertLiveChain,
  assertProfileRunnable,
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
    liquidityHype: 2n * 10n ** 16n,
    minLiquidityHype: 5n * 10n ** 15n,
    buyFeeBps: 100,
    normalFeeBps: 100,
    alreadyCopied: false,
    echoHypeBalance: 2n * 10n ** 16n,
    copyBps: 2_000n,
    hypeUsdWad: 3_000n * WAD,
    minBuyUsdWad: WAD,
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
    expect(ink.deploymentsFile).toBe("deployments/763373.json");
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
  it("keeps the 0.02 ETH practice pool above the 0.005 ETH floor", () => {
    const ink = profileById("ink-sepolia");
    const seed = BigInt(ink.seedNativeWei);
    const floor = minLiquidityWei(ink, {});
    expect(seed).toBe(2n * 10n ** 16n);
    expect(floor).toBe(5n * 10n ** 15n);
    expect(seed > floor).toBe(true);
    expect(engineDefaults(ink).minLiquidityHype).toBe(floor);
    expect(engineDefaults(ink).nativeSymbol).toBe("ETH");
  });

  it("prices $50 activation, $10 death, and a $1 copy at the $3,000 practice ETH price", () => {
    const ethUsd = 3_000n * WAD;
    const mintNative = (50n * WAD * WAD) / ethUsd;
    const deathNative = (10n * WAD * WAD) / ethUsd;
    const minCopyNative = (1n * WAD * WAD) / ethUsd;
    expect(mintNative).toBe((50n * WAD) / 3_000n);
    expect(deathNative).toBe((10n * WAD) / 3_000n);
    expect(minCopyNative).toBe(WAD / 3_000n);

    const sized = sizeBuy({
      echoHypeBalance: 2n * 10n ** 16n,
      copyBps: 2_000n,
      hypeUsdWad: ethUsd,
      minBuyUsdWad: WAD,
      liquidityHype: 2n * 10n ** 16n,
      maxLiquidityBps: 200n,
      nativeSymbol: "ETH",
    });
    expect(sized.ok).toBe(true);
    if (sized.ok) {
      expect(sized.reason).toContain("ETH");
      expect(sized.reason).not.toContain("HYPE");
    }
  });

  it("does not skip a 0.02 ETH pool for the liquidity floor, and still copies a $1 buy", () => {
    const decision = decideBuy(buy());
    expect(decision.kind).toBe("copy_buy");
    expect(decision.code).not.toBe("liquidity_below_floor");
  });

  it("keeps Elysium testnet on the 1 HYPE floor and $20 practice price", () => {
    const elysium = profileById("elysium-testnet");
    expect(BigInt(elysium.seedNativeWei)).toBe(2n * 10n ** 17n);
    expect(minLiquidityWei(elysium, {})).toBe(WAD);
    expect(elysium.nativeUsd).toBe(20);
  });
});
