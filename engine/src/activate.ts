import { getAddress, isAddress, zeroAddress, type Address } from "viem";

export const READ_ONLY_MESSAGE = "Activation is paused while the engine is in read-only mode.";
export const INVALID_ADDRESS_MESSAGE = "Paste a valid wallet address, starting with 0x and 40 letters or numbers after it.";
export const ZERO_ADDRESS_MESSAGE = "That address cannot activate a Mimiq. Paste the wallet that holds the $MIMQ.";
export const ALREADY_LIVE_MESSAGE = "This wallet already has a living Mimiq.";
export const BELOW_FIFTY_MESSAGE = "This wallet needs at least $50 of $MIMQ to activate a Mimiq.";
export const RATE_LIMIT_MESSAGE = "Too many activation requests from this network. Wait a minute and try again.";
export const IN_FLIGHT_MESSAGE = "This wallet is already being activated. Wait for that request to finish.";
export const COOLDOWN_MESSAGE = "This wallet was just activated. Wait a few seconds before trying again.";
export const GENERIC_ACTIVATE_MESSAGE = "The activation did not go through. Check that this wallet holds at least $50 of $MIMQ, then try again.";

const RATE_LIMIT_MAX = 5;
const RATE_LIMIT_WINDOW_MS = 60_000;
const COOLDOWN_MS = 15_000;

export type ActivateOk = { ok: true; holder: Address; mimiqWallet: Address; txHash: string };
export type ActivateErr = { error: string; mimiqWallet?: Address };
export type ActivateResponse = { status: number; body: ActivateOk | ActivateErr };

export type ActivateChain = {
  walletOf: (holder: Address) => Promise<Address>;
  simulateActivateFor: (holder: Address) => Promise<void>;
  sendActivateFor: (holder: Address) => Promise<{ txHash: string; mimiqWallet: Address }>;
  refresh: () => Promise<void>;
};

export type ActivateService = {
  handle: (input: { address: unknown; ip: string; execute: boolean; hasSigner: boolean }) => Promise<ActivateResponse>;
};

export function clientIp(headers: { [key: string]: string | string[] | undefined }, fallback = "unknown"): string {
  const forwarded = headers["x-forwarded-for"];
  const forwardedText = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  if (forwardedText?.trim()) return forwardedText.split(",")[0]!.trim();
  const real = headers["x-real-ip"];
  const realText = Array.isArray(real) ? real[0] : real;
  if (realText?.trim()) return realText.trim();
  return fallback;
}

export function parseHolderAddress(value: unknown): { ok: true; address: Address } | { ok: false; error: string } {
  if (typeof value !== "string") return { ok: false, error: INVALID_ADDRESS_MESSAGE };
  const trimmed = value.trim();
  if (!isAddress(trimmed, { strict: false })) return { ok: false, error: INVALID_ADDRESS_MESSAGE };
  const address = getAddress(trimmed);
  if (address === zeroAddress) return { ok: false, error: ZERO_ADDRESS_MESSAGE };
  return { ok: true, address };
}

export function plainActivateError(error: unknown): string {
  const raw = collect(error);
  if (/below \$50/i.test(raw)) return BELOW_FIFTY_MESSAGE;
  if (/\blive\b/i.test(raw)) return ALREADY_LIVE_MESSAGE;
  if (/paused/i.test(raw)) return "Mimiqo is paused. New Mimiqs cannot be activated until the owner unpauses it.";
  if (/\bprice\b/i.test(raw)) return "The $MIMQ price is being refreshed. Try Activate Mimiq again in a minute.";
  if (/\bholder\b/i.test(raw)) return "This address cannot activate a Mimiq. Use the wallet that holds the $MIMQ.";
  if (/operator/i.test(raw)) return "The engine operator cannot activate a Mimiq right now. Try again later.";
  if (/insufficient funds|gas required exceeds/i.test(raw)) return "The engine operator does not have enough ETH to pay the activation gas.";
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

export function createActivateService(chain: ActivateChain, now: () => number = Date.now): ActivateService {
  const hits = new Map<string, number[]>();
  const inFlight = new Set<string>();
  const cooldownUntil = new Map<string, number>();

  function limited(ip: string): boolean {
    const stamp = now();
    const recent = (hits.get(ip) ?? []).filter((at) => stamp - at < RATE_LIMIT_WINDOW_MS);
    if (recent.length >= RATE_LIMIT_MAX) {
      hits.set(ip, recent);
      return true;
    }
    recent.push(stamp);
    hits.set(ip, recent);
    return false;
  }

  return {
    async handle(input) {
      if (limited(input.ip || "unknown")) {
        return { status: 429, body: { error: RATE_LIMIT_MESSAGE } };
      }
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
      const until = cooldownUntil.get(key) ?? 0;
      if (until > now()) {
        return { status: 429, body: { error: COOLDOWN_MESSAGE } };
      }

      inFlight.add(key);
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
        cooldownUntil.set(key, now() + COOLDOWN_MS);
        return {
          status: 200,
          body: { ok: true, holder, mimiqWallet: sent.mimiqWallet, txHash: sent.txHash },
        };
      } catch (error) {
        cooldownUntil.set(key, now() + COOLDOWN_MS);
        return { status: 502, body: { error: plainActivateError(error) } };
      } finally {
        inFlight.delete(key);
      }
    },
  };
}
