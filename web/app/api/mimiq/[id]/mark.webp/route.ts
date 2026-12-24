import { normalizeMimiqId } from "@/lib/present";
import { rasterSigil } from "@/lib/raster";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const raw = (await context.params).id;
  const id = normalizeMimiqId(raw);
  if (!/^0x[a-fA-F0-9]{40,64}$/.test(id)) {
    return new Response("That is not a Mimiq id.", { status: 400 });
  }
  const url = new URL(request.url);
  const retired = url.searchParams.get("retired") === "1";
  const asked = Number(url.searchParams.get("w") ?? "128");
  const width = Number.isFinite(asked) ? Math.max(32, Math.min(480, Math.round(asked))) : 128;
  const body = await rasterSigil(id, retired, width);
  return new Response(new Uint8Array(body), {
    headers: {
      "content-type": "image/webp",
      "cache-control": "public, max-age=31536000, immutable",
    },
  });
}
