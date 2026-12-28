import { timingSafeEqual } from "node:crypto";
import { getAddress, isAddress, zeroAddress, type Address } from "viem";

export const READ_ONLY_MESSAGE = "Activation is paused while the engine is in read-only mode.";
export const INVALID_ADDRESS_MESSAGE = "Paste a valid wallet address, starting with 0x and 40 letters or numbers after it.";
export const ZERO_ADDRESS_MESSAGE = "That address cannot activate a Mimiq. Paste the wallet that holds the $MIMIQ.";
export const ALREADY_LIVE_MESSAGE = "This wallet already has a living Mimiq.";
export const BELOW_FIFTY_MESSAGE = "This wallet needs at least $50 of $MIMIQ to activate a Mimiq.";
export const RATE_LIMIT_MESSAGE = "Too many activation requests from this network. Wait a minute and try again.";
export const GLOBAL_RATE_LIMIT_MESSAGE = "Too many activation requests right now. Wait a minute and try again.";
export const IN_FLIGHT_MESSAGE = "This wallet is already being activated. Wait for that request to finish.";
export const GLOBAL_IN_FLIGHT_MESSAGE = "Too many activations are already in progress. Wait a moment and try again.";
export const COOLDOWN_MESSAGE = "This wallet was just activated. Wait a few seconds before trying again.";
export const GENERIC_ACTIVATE_MESSAGE = "The activation did not go through. Check that this wallet holds at least $50 of $MIMIQ, then try again.";
export const MISSING_WALLET_MESSAGE =
  "The activation transaction confirmed on-chain, but the RPC was slow to return your new Mimiq address. Refresh in a few seconds to view it.";

const RATE_LIMIT_MAX = 5;
const GLOBAL_RATE_LIMIT_MAX = 20;
const GLOBAL_IN_FLIGHT_MAX = 3;
const RATE_LIMIT_WINDOW_MS = 60_000;
const COOLDOWN_MS = 15_000;
const MAX_MAP_SIZE = 2_000;

export type ActivateOk = { ok: true; holder: Address; mimiqWallet: Address; txHash: string };
export type ActivateErr = { error: string; mimiqWallet?: Address };
export type ActivateResponse = { status: number; body: ActivateOk | ActivateErr };

export type ActivateChain = {
  walletOf: (holder: Address) => Promise<Address>;
  simulateActivateFor: (holder: Address) => Promise<void>;
  sendActivateFor: (holder: Address) => Promise<{ txHash: string; mimiqWallet: Address }>;
  refresh: () => Promise<void>;
};

export type ActivateLimits = {
  perIpMax?: number;
  globalMax?: number;
  globalInFlightMax?: number;
  windowMs?: number;
  cooldownMs?: number;
  maxMapSize?: number;
};

export type ActivateService = {
  handle: (input: { address: unknown; ip: string; execute: boolean; hasSigner: boolean }) => Promise<ActivateResponse>;
  mapSizes?: () => { hits: number; cooldownUntil: number };
};

function headerValue(headers: { [key: string]: string | string[] | undefined }, name: string): string {
  const value = headers[name];
  const text = Array.isArray(value) ? value[0] : value;
  return text?.trim() ?? "";
}

export function secretsMatch(expected: string, provided: string): boolean {
  const left = Buffer.from(expected);
  const right = Buffer.from(provided);
  if (left.length === 0 || left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

/** Trust a forwarded client IP only when the shared proxy secret matches. */
export function trustedClientIp(
  headers: { [key: string]: string | string[] | undefined },
  socketIp: string,
  secret = process.env.ENGINE_ACTIVATE_SECRET,
): string {
  const fallback = socketIp || "unknown";
  if (!secret) return fallback;
  const provided = headerValue(headers, "x-mimiqo-proxy-secret");
  if (!provided || !secretsMatch(secret, provided)) return fallback;
  const forwarded = headerValue(headers, "x-mimiqo-client-ip");
  return forwarded || fallback;
}

export function parseHolderAddress(value: unknown): { ok: true; address: Address } | { ok: false; error: string } {
  if (typeof value !== "string") return { ok: false, error: INVALID_ADDRESS_MESSAGE };
  const trimmed = value.trim();
  if (!/^0x[a-fA-F0-9]{40}$/.test(trimmed) || !isAddress(trimmed, { strict: false })) {
    return { ok: false, error: INVALID_ADDRESS_MESSAGE };
  }
  const address = getAddress(trimmed);
  if (address === zeroAddress) return { ok: false, error: ZERO_ADDRESS_MESSAGE };
  return { ok: true, address };
}

export function plainActivateError(error: unknown): string {
  const raw = collect(error);
  if (/below \$50/i.test(raw)) return BELOW_FIFTY_MESSAGE;
  if (/\blive\b/i.test(raw)) return ALREADY_LIVE_MESSAGE;
  if (/paused/i.test(raw)) return "Mimiqo is paused. New Mimiqs cannot be activated until the owner unpauses it.";
  if (/\bprice\b/i.test(raw)) return "The $MIMIQ price is being refreshed. Try Activate Mimiq again in a minute.";
  if (/\bholder\b/i.test(raw)) return "This address cannot activate a Mimiq. Use the wallet that holds the $MIMIQ.";
  if (/operator/i.test(raw)) return "The engine operator cannot activate a Mimiq right now. Try again later.";
  if (/insufficient funds|gas required exceeds/i.test(raw)) return "The engine operator does not have enough ETH to pay the activation gas.";
  if (/activate missing wallet/i.test(raw)) return MISSING_WALLET_MESSAGE;
  if (/timeout|timed out|network|rpc|fetch failed/i.test(raw)) return "The chain RPC did not answer. Wait a moment and try again.";
  return GENERIC_ACTIVATE_MESSAGE;
}

function collect(error: unknown): string {
  if (!error) return "";
  if (typeof error === "string") return error;
  if (error instanceof Error) {
    const extra = error as Error & { shortMessage?: string; details?: string; cause?: unknown };
    return [extra.message, extra.shortMessage, extra.details, collect(extra.cause)].filter(Boolean).join(" ");
  }
  return String(error);
}

function pruneHits(hits: Map<string, number[]>, now: number, windowMs: number, maxSize: number) {
  for (const [key, stamps] of hits) {
    const recent = stamps.filter((at) => now - at < windowMs);
    if (recent.length === 0) hits.delete(key);
    else hits.set(key, recent);
  }
  evictOldest(hits, maxSize, (stamps) => stamps[0] ?? 0);
}

function pruneCooldowns(cooldowns: Map<string, number>, now: number, maxSize: number) {
  for (const [key, until] of cooldowns) {
    if (until <= now) cooldowns.delete(key);
  }
  evictOldest(cooldowns, maxSize, (until) => until);
}

function evictOldest<T>(map: Map<string, T>, maxSize: number, rank: (value: T) => number) {
  if (map.size <= maxSize) return;
  const ordered = [...map.entries()].sort((a, b) => rank(a[1]) - rank(b[1]));
  for (const [key] of ordered) {
    if (map.size <= maxSize) break;
    map.delete(key);
  }
}

export function createActivateService(
  chain: ActivateChain,
  now: () => number = Date.now,
  limits: ActivateLimits = {},
): ActivateService {
  const perIpMax = limits.perIpMax ?? RATE_LIMIT_MAX;
  const globalMax = limits.globalMax ?? GLOBAL_RATE_LIMIT_MAX;
  const globalInFlightMax = limits.globalInFlightMax ?? GLOBAL_IN_FLIGHT_MAX;
  const windowMs = limits.windowMs ?? RATE_LIMIT_WINDOW_MS;
  const cooldownMs = limits.cooldownMs ?? COOLDOWN_MS;
  const maxMapSize = limits.maxMapSize ?? MAX_MAP_SIZE;

  const hits = new Map<string, number[]>();
  const inFlight = new Set<string>();
  const cooldownUntil = new Map<string, number>();
  let globalHits: number[] = [];
  let globalInFlight = 0;

  function limited(ip: string): "ip" | "global" | null {
    const stamp = now();
    pruneHits(hits, stamp, windowMs, maxMapSize);
    pruneCooldowns(cooldownUntil, stamp, maxMapSize);
    globalHits = globalHits.filter((at) => stamp - at < windowMs);
    if (globalHits.length >= globalMax) return "global";
    const recent = hits.get(ip) ?? [];
    if (recent.length >= perIpMax) {
      hits.set(ip, recent);
      return "ip";
    }
    recent.push(stamp);
    hits.set(ip, recent);
    pruneHits(hits, stamp, windowMs, maxMapSize);
    globalHits.push(stamp);
    return null;
  }

  return {
    mapSizes: () => ({ hits: hits.size, cooldownUntil: cooldownUntil.size }),
    async handle(input) {
      const limit = limited(input.ip || "unknown");
      if (limit === "global") return { status: 429, body: { error: GLOBAL_RATE_LIMIT_MESSAGE } };
      if (limit === "ip") return { status: 429, body: { error: RATE_LIMIT_MESSAGE } };

      const parsed = parseHolderAddress(input.address);
      if (!parsed.ok) return { status: 400, body: { error: parsed.error } };
      const holder = parsed.address;
      const key = holder.toLowerCase();

      if (!input.execute || !input.hasSigner) {
        return { status: 503, body: { error: READ_ONLY_MESSAGE } };
      }
      if (inFlight.has(key)) {
        return { status: 409, body: { error: IN_FLIGHT_MESSAGE } };
      }
      if (globalInFlight >= globalInFlightMax) {
        return { status: 429, body: { error: GLOBAL_IN_FLIGHT_MESSAGE } };
      }
      pruneCooldowns(cooldownUntil, now(), maxMapSize);
      const until = cooldownUntil.get(key) ?? 0;
      if (until > now()) {
        return { status: 429, body: { error: COOLDOWN_MESSAGE } };
      }

      inFlight.add(key);
      globalInFlight += 1;
      try {
        const living = await chain.walletOf(holder);
        if (living && living !== zeroAddress) {
          return { status: 409, body: { error: ALREADY_LIVE_MESSAGE, mimiqWallet: living } };
        }
        try {
          await chain.simulateActivateFor(holder);
        } catch (error) {
          const message = plainActivateError(error);
          const status = message === ALREADY_LIVE_MESSAGE ? 409 : 400;
          if (status === 409) {
            const again = await chain.walletOf(holder).catch(() => zeroAddress);
            return { status, body: { error: message, mimiqWallet: again !== zeroAddress ? again : undefined } };
          }
          return { status, body: { error: message } };
        }

        const sent = await chain.sendActivateFor(holder);
        await chain.refresh().catch(() => undefined);
        cooldownUntil.set(key, now() + cooldownMs);
        pruneCooldowns(cooldownUntil, now(), maxMapSize);
        return {
          status: 200,
          body: { ok: true, holder, mimiqWallet: sent.mimiqWallet, txHash: sent.txHash },
        };
      } catch (error) {
        cooldownUntil.set(key, now() + cooldownMs);
        pruneCooldowns(cooldownUntil, now(), maxMapSize);
        return { status: 502, body: { error: plainActivateError(error) } };
      } finally {
        inFlight.delete(key);
        globalInFlight = Math.max(0, globalInFlight - 1);
      }
    },
  };
}
