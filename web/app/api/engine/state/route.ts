import { attachEthUsd } from "@/lib/book";

export const dynamic = "force-dynamic";

const ENGINE = process.env.ENGINE_URL ?? "http://127.0.0.1:8787";

export async function GET() {
  try {
    const response = await fetch(`${ENGINE}/api/state`, { cache: "no-store" });
    if (!response.ok) return Response.json({ connected: false });
    const payload = (await response.json()) as Record<string, unknown> & { connected?: boolean };
    if (payload.connected === false) return Response.json(payload);
    return Response.json(await attachEthUsd(payload));
  } catch {
    return Response.json({ connected: false });
  }
}
