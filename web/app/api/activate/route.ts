export const dynamic = "force-dynamic";

const ENGINE = process.env.ENGINE_URL ?? "http://127.0.0.1:8787";
const TIMEOUT_MS = 90_000;
const MAX_BODY_BYTES = 1024;
const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";

function clientIp(request: Request): string {
  const real = request.headers.get("x-real-ip");
  if (real?.trim()) return real.trim();
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded?.trim()) {
    const parts = forwarded.split(",").map((part) => part.trim()).filter(Boolean);
    if (parts.length > 0) return parts[parts.length - 1]!;
  }
  return "unknown";
}

function validAddress(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const address = value.trim();
  return /^0x[a-fA-F0-9]{40}$/.test(address) && address.toLowerCase() !== ZERO_ADDRESS;
}

function allowlisted(payload: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of ["ok", "error", "holder", "mimiqWallet", "txHash"] as const) {
    if (key in payload) out[key] = payload[key];
  }
  return out;
}

function plainError(status: number, fallback: string): string {
  if (status === 503) return "Activation is paused while the engine is in read-only mode.";
  if (status === 429) return "Too many activation requests. Wait a minute and try again.";
  return fallback;
}

export async function POST(request: Request) {
  const raw = await request.text();
  if (Buffer.byteLength(raw, "utf8") > MAX_BODY_BYTES) {
    return Response.json({ error: "That activation request is too large. Send only a wallet address." }, { status: 413 });
  }

  let body: unknown;
  try {
    body = raw ? JSON.parse(raw) : {};
  } catch {
    return Response.json({ error: "Send a wallet address to activate a Mimiq." }, { status: 400 });
  }

  const address = body && typeof body === "object" && "address" in body ? (body as { address: unknown }).address : undefined;
  if (!validAddress(address)) {
    const zero = typeof address === "string" && address.trim().toLowerCase() === ZERO_ADDRESS;
    return Response.json(
      {
        error: zero
          ? "That address cannot activate a Mimiq. Paste the wallet that holds the $MIMIQ."
          : "Paste a valid wallet address, starting with 0x and 40 letters or numbers after it.",
      },
      { status: 400 },
    );
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const ip = clientIp(request);
    const headers: Record<string, string> = {
      "content-type": "application/json",
      "x-mimiqo-client-ip": ip,
    };
    const secret = process.env.ENGINE_ACTIVATE_SECRET;
    if (secret) headers["x-mimiqo-proxy-secret"] = secret;

    const response = await fetch(`${ENGINE}/api/activate`, {
      method: "POST",
      headers,
      body: JSON.stringify({ address: address.trim() }),
      cache: "no-store",
      signal: controller.signal,
    });
    const payload = (await response.json().catch(() => null)) as Record<string, unknown> | null;
    if (!payload || typeof payload !== "object") {
      return Response.json({ error: "The activation service sent an unreadable reply. Try again in a moment." }, { status: 502 });
    }
    const clean = allowlisted(payload);
    if (!response.ok) {
      const error = typeof clean.error === "string" && clean.error.trim()
        ? clean.error
        : plainError(response.status, "The activation did not go through. Try again in a moment.");
      return Response.json({ ...clean, error }, { status: response.status });
    }
    return Response.json(clean, { status: 200 });
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "AbortError";
    return Response.json(
      {
        error: timedOut
          ? "Activation timed out. Wait a moment, then open the wallet profile to see if the Mimiq is already alive."
          : "The activation service is unreachable. Try again in a moment.",
      },
      { status: 503 },
    );
  } finally {
    clearTimeout(timer);
  }
}
