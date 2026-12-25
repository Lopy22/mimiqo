import { afterEach, describe, expect, it } from "vitest";
import { getAddress, zeroAddress, type Address } from "viem";
import { startApi } from "../src/api.js";
import {
  ALREADY_LIVE_MESSAGE,
  BELOW_FIFTY_MESSAGE,
  COOLDOWN_MESSAGE,
  GLOBAL_IN_FLIGHT_MESSAGE,
  GLOBAL_RATE_LIMIT_MESSAGE,
  IN_FLIGHT_MESSAGE,
  INVALID_ADDRESS_MESSAGE,
  RATE_LIMIT_MESSAGE,
  READ_ONLY_MESSAGE,
  ZERO_ADDRESS_MESSAGE,
  createActivateService,
  parseHolderAddress,
  plainActivateError,
  trustedClientIp,
  type ActivateChain,
} from "../src/activate.js";
import { emptyState } from "../src/loop.js";
import { snapshotOf } from "../src/snapshot.js";

const HOLDER = "0x1111111111111111111111111111111111111111" as Address;
const MIMIQ = "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa" as Address;
const TX = "0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb";

function chain(overrides: Partial<ActivateChain> = {}): ActivateChain {
  return {
    walletOf: async () => zeroAddress,
    simulateActivateFor: async () => undefined,
    sendActivateFor: async () => ({ txHash: TX, mimiqWallet: MIMIQ }),
    refresh: async () => undefined,
    ...overrides,
  };
}

describe("activate address checks", () => {
  it("rejects an invalid address and the zero address", () => {
    expect(parseHolderAddress("not-an-address")).toEqual({ ok: false, error: INVALID_ADDRESS_MESSAGE });
    expect(parseHolderAddress("0x123")).toEqual({ ok: false, error: INVALID_ADDRESS_MESSAGE });
    expect(parseHolderAddress(zeroAddress)).toEqual({ ok: false, error: ZERO_ADDRESS_MESSAGE });
  });

  it("never returns a raw Solidity revert string", () => {
    expect(plainActivateError(new Error('execution reverted: "below $50"'))).toBe(BELOW_FIFTY_MESSAGE);
    expect(plainActivateError(new Error("execution reverted: live"))).toBe(ALREADY_LIVE_MESSAGE);
    expect(plainActivateError(new Error("VM Exception: revert paused"))).not.toMatch(/revert|paused"|execution/i);
  });
});

describe("activate service", () => {
  it("returns 503 in read-only mode before any chain call", async () => {
    let called = false;
    const service = createActivateService(
      chain({
        walletOf: async () => {
          called = true;
          return zeroAddress;
        },
      }),
    );
    const result = await service.handle({ address: HOLDER, ip: "1.1.1.1", execute: false, hasSigner: true });
    expect(result).toEqual({ status: 503, body: { error: READ_ONLY_MESSAGE } });
    expect(called).toBe(false);
  });

  it("returns 409 when the wallet already has a living Mimiq", async () => {
    const service = createActivateService(chain({ walletOf: async () => MIMIQ }));
    const result = await service.handle({ address: HOLDER, ip: "1.1.1.1", execute: true, hasSigner: true });
    expect(result.status).toBe(409);
    expect(result.body).toEqual({ error: ALREADY_LIVE_MESSAGE, mimiqWallet: MIMIQ });
  });

  it("returns 400 when simulation reverts below $50", async () => {
    const service = createActivateService(
      chain({
        simulateActivateFor: async () => {
          throw new Error('execution reverted: "below $50"');
        },
      }),
    );
    const result = await service.handle({ address: HOLDER, ip: "1.1.1.1", execute: true, hasSigner: true });
    expect(result).toEqual({ status: 400, body: { error: BELOW_FIFTY_MESSAGE } });
  });

  it("locks an in-flight address and rate-limits a noisy IP", async () => {
    let release: () => void = () => undefined;
    const blocked = new Promise<void>((resolve) => {
      release = resolve;
    });
    const service = createActivateService(
      chain({
        sendActivateFor: async () => {
          await blocked;
          return { txHash: TX, mimiqWallet: MIMIQ };
        },
      }),
    );
    const first = service.handle({ address: HOLDER, ip: "9.9.9.9", execute: true, hasSigner: true });
    await new Promise((resolve) => setTimeout(resolve, 10));
    const second = await service.handle({ address: HOLDER, ip: "8.8.8.8", execute: true, hasSigner: true });
    expect(second).toEqual({ status: 409, body: { error: IN_FLIGHT_MESSAGE } });
    release();
    const done = await first;
    expect(done.status).toBe(200);

    const limited = createActivateService(chain());
    for (let i = 0; i < 5; i += 1) {
      const ok = await limited.handle({ address: `0x${(i + 2).toString(16).padStart(40, "0")}`, ip: "3.3.3.3", execute: true, hasSigner: true });
      expect(ok.status).toBe(200);
    }
    const sixth = await limited.handle({ address: HOLDER, ip: "3.3.3.3", execute: true, hasSigner: true });
    expect(sixth).toEqual({ status: 429, body: { error: RATE_LIMIT_MESSAGE } });
  });

  it("sends activateFor and returns the new Mimiq wallet", async () => {
    let refreshed = false;
    const service = createActivateService(
      chain({
        refresh: async () => {
          refreshed = true;
        },
      }),
    );
    const result = await service.handle({ address: HOLDER, ip: "1.1.1.1", execute: true, hasSigner: true });
    expect(result).toEqual({
      status: 200,
      body: { ok: true, holder: getAddress(HOLDER), mimiqWallet: MIMIQ, txHash: TX },
    });
    expect(refreshed).toBe(true);
    const again = await service.handle({ address: HOLDER, ip: "1.1.1.1", execute: true, hasSigner: true });
    expect(again).toEqual({ status: 429, body: { error: COOLDOWN_MESSAGE } });
  });

  it("applies a global rate limit and global in-flight cap across distinct IPs", async () => {
    const limited = createActivateService(chain(), Date.now, { globalMax: 3, perIpMax: 5 });
    for (let i = 0; i < 3; i += 1) {
      const ok = await limited.handle({
        address: `0x${(i + 10).toString(16).padStart(40, "0")}`,
        ip: `5.5.5.${i + 1}`,
        execute: true,
        hasSigner: true,
      });
      expect(ok.status).toBe(200);
    }
    const fourth = await limited.handle({ address: HOLDER, ip: "5.5.5.9", execute: true, hasSigner: true });
    expect(fourth).toEqual({ status: 429, body: { error: GLOBAL_RATE_LIMIT_MESSAGE } });

    let release: () => void = () => undefined;
    const blocked = new Promise<void>((resolve) => {
      release = resolve;
    });
    const inflight = createActivateService(
      chain({
        sendActivateFor: async () => {
          await blocked;
          return { txHash: TX, mimiqWallet: MIMIQ };
        },
      }),
      Date.now,
      { globalInFlightMax: 2, globalMax: 20 },
    );
    const first = inflight.handle({ address: "0x2222222222222222222222222222222222222222", ip: "6.6.6.1", execute: true, hasSigner: true });
    const second = inflight.handle({ address: "0x3333333333333333333333333333333333333333", ip: "6.6.6.2", execute: true, hasSigner: true });
    await new Promise((resolve) => setTimeout(resolve, 10));
    const third = await inflight.handle({ address: "0x4444444444444444444444444444444444444444", ip: "6.6.6.3", execute: true, hasSigner: true });
    expect(third).toEqual({ status: 429, body: { error: GLOBAL_IN_FLIGHT_MESSAGE } });
    release();
    expect((await first).status).toBe(200);
    expect((await second).status).toBe(200);
  });

  it("bounds hits and cooldown maps", async () => {
    const service = createActivateService(chain(), Date.now, { maxMapSize: 3, perIpMax: 5, globalMax: 50 });
    for (let i = 0; i < 6; i += 1) {
      await service.handle({
        address: `0x${(i + 20).toString(16).padStart(40, "0")}`,
        ip: `7.7.7.${i + 1}`,
        execute: true,
        hasSigner: true,
      });
    }
    const sizes = service.mapSizes?.();
    expect(sizes?.hits).toBeLessThanOrEqual(3);
    expect(sizes?.cooldownUntil).toBeLessThanOrEqual(3);
  });
});

describe("trusted client ip", () => {
  it("ignores spoofed forwarded headers without a matching secret", () => {
    expect(
      trustedClientIp(
        { "x-forwarded-for": "9.9.9.9", "x-real-ip": "8.8.8.8", "x-mimiqo-client-ip": "7.7.7.7" },
        "127.0.0.1",
        "expected-secret",
      ),
    ).toBe("127.0.0.1");
    expect(
      trustedClientIp(
        { "x-mimiqo-client-ip": "7.7.7.7", "x-mimiqo-proxy-secret": "wrong-secret" },
        "127.0.0.1",
        "expected-secret",
      ),
    ).toBe("127.0.0.1");
  });

  it("uses x-mimiqo-client-ip when the shared secret matches", () => {
    expect(
      trustedClientIp(
        { "x-mimiqo-client-ip": "7.7.7.7", "x-mimiqo-proxy-secret": "expected-secret", "x-forwarded-for": "9.9.9.9" },
        "127.0.0.1",
        "expected-secret",
      ),
    ).toBe("7.7.7.7");
  });
});

describe("activate http route", () => {
  const apis: Array<{ close: () => Promise<void> }> = [];
  afterEach(async () => {
    while (apis.length) await apis.pop()?.close();
  });

  it("exposes POST /api/activate and returns plain-English JSON", async () => {
    const service = createActivateService(chain());
    const api = await startApi(0, () => snapshotOf(emptyState(), 1, 1, 1), {
      activate: service,
      execute: () => true,
      hasSigner: () => true,
    });
    apis.push(api);
    const bad = await fetch(`http://127.0.0.1:${api.port}/api/activate`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ address: "nope" }),
    });
    expect(bad.status).toBe(400);
    expect(await bad.json()).toEqual({ error: INVALID_ADDRESS_MESSAGE });

    const ok = await fetch(`http://127.0.0.1:${api.port}/api/activate`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "4.4.4.4" },
      body: JSON.stringify({ address: HOLDER }),
    });
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual({ ok: true, holder: getAddress(HOLDER), mimiqWallet: MIMIQ, txHash: TX });
  });

  it("ignores spoofed X-Forwarded-For unless the proxy secret matches", async () => {
    const seen: string[] = [];
    const inner = createActivateService(chain());
    const previous = process.env.ENGINE_ACTIVATE_SECRET;
    delete process.env.ENGINE_ACTIVATE_SECRET;
    const api = await startApi(0, () => snapshotOf(emptyState(), 1, 1, 1), {
      activate: {
        handle: async (input) => {
          seen.push(input.ip);
          return inner.handle(input);
        },
      },
      execute: () => true,
      hasSigner: () => true,
    });
    apis.push(api);
    await fetch(`http://127.0.0.1:${api.port}/api/activate`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": "9.9.9.9",
        "x-mimiqo-client-ip": "8.8.8.8",
        "x-mimiqo-proxy-secret": "nope",
      },
      body: JSON.stringify({ address: HOLDER }),
    });
    expect(seen[0]).toMatch(/127\.0\.0\.1|::1|::ffff:127\.0\.0\.1/);

    process.env.ENGINE_ACTIVATE_SECRET = "proxy-secret";
    await fetch(`http://127.0.0.1:${api.port}/api/activate`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": "9.9.9.9",
        "x-mimiqo-client-ip": "8.8.8.8",
        "x-mimiqo-proxy-secret": "proxy-secret",
      },
      body: JSON.stringify({ address: "0x2222222222222222222222222222222222222222" }),
    });
    expect(seen[1]).toBe("8.8.8.8");
    if (previous === undefined) delete process.env.ENGINE_ACTIVATE_SECRET;
    else process.env.ENGINE_ACTIVATE_SECRET = previous;
  });
});
