import { readFileSync } from "node:fs";
import path from "node:path";
import { brokerOf } from "@/lib/broker";
import { normalizeMimiqId } from "@/lib/present";
import { sigilMarkup } from "@/lib/sigil";

function texture(name: string): string {
  const bytes = readFileSync(path.join(process.cwd(), "public", "sigils", `${name}.webp`));
  return `data:image/webp;base64,${bytes.toString("base64")}`;
}

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const id = normalizeMimiqId((await context.params).id);
  if (!/^0x[a-fA-F0-9]{40,64}$/.test(id)) {
    return new Response("A wallet address starts with 0x and has 40 letters or numbers.", { status: 400 });
  }
  const retired = new URL(request.url).searchParams.get("retired") === "1";
  const material = retired ? "retired" : brokerOf(id).materialSlug;
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n${sigilMarkup({
    address: id,
    retired,
    textureHref: texture(material),
    depth: true,
    salt: "api",
  })}`;
  return new Response(body, {
    headers: {
      "content-type": "image/svg+xml; charset=utf-8",
      "cache-control": "public, max-age=86400",
    },
  });
}
