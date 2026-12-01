export const dynamic = "force-dynamic";

const ENGINE = process.env.ENGINE_URL ?? "http://127.0.0.1:8787";

export async function GET() {
  try {
    const response = await fetch(`${ENGINE}/api/state`, { cache: "no-store" });
    if (!response.ok) return Response.json({ connected: false });
    return new Response(await response.text(), { headers: { "content-type": "application/json" } });
  } catch {
    return Response.json({ connected: false });
  }
}
