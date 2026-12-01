export const dynamic = "force-dynamic";

const ENGINE = process.env.ENGINE_URL ?? "http://127.0.0.1:8787";

export async function GET() {
  try {
    const response = await fetch(`${ENGINE}/events`, { cache: "no-store" });
    if (!response.ok || !response.body) return new Response("down", { status: 502 });
    return new Response(response.body, {
      headers: {
        "content-type": "text/event-stream",
        "cache-control": "no-cache",
        connection: "keep-alive",
      },
    });
  } catch {
    return new Response("down", { status: 502 });
  }
}
