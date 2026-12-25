export const dynamic = "force-dynamic";

const ENGINE = process.env.ENGINE_URL ?? "http://127.0.0.1:8787";
const TIMEOUT_MS = 90_000;

function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded?.trim()) return forwarded.split(",")[0]!.trim();
  const real = request.headers.get("x-real-ip");
  if (real?.trim()) return real.trim();
  return "unknown";
}

function plainError(status: number, fallback: string): string {
  if (status === 503) return "Activation is paused while the engine is in read-only mode.";
  if (status === 429) return "Too many activation requests. Wait a minute and try again.";
  return fallback;
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Send a wallet address to activate a Mimiq." }, { status: 400 });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const ip = clientIp(request);
    const response = await fetch(`${ENGINE}/api/activate`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": ip,
        "x-real-ip": ip,
      },
      body: JSON.stringify(body ?? {}),
      cache: "no-store",
      signal: controller.signal,
    });
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    if (!payload || typeof payload !== "object") {
      return Response.json({ error: "The activation service sent an unreadable reply. Try again in a moment." }, { status: 502 });
    }
    if (!response.ok) {
      const error = typeof payload.error === "string" && payload.error.trim()
        ? payload.error
        : plainError(response.status, "The activation did not go through. Try again in a moment.");
      return Response.json({ ...payload, error }, { status: response.status });
    }
    return Response.json(payload, { status: 200 });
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
