import path from "node:path";
import sharp from "sharp";
import { sigilChoice, sigilMarkup } from "@/lib/sigil";

const cache = new Map<string, Buffer>();

function svgPng(svg: string, width: number, height: number) {
  const density = Math.max(96, Math.round((width / 400) * 144));
  return sharp(Buffer.from(svg), { density }).resize(width, height, { fit: "fill" }).png().toBuffer();
}

/** Small WebP of a sigil. The hero keeps the live vector; this is for rows and the grid. */
export async function rasterSigil(id: string, retired: boolean, width: number): Promise<Buffer> {
  const hex = id.replace(/^0x/i, "");
  id = `0x${hex.padStart(hex.length > 40 ? 64 : 40, "0")}`;
  const key = `${id.toLowerCase()}:${retired ? 1 : 0}:${width}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const choice = sigilChoice(id, retired);
  const height = Math.round((width * 460) / 400);
  const base = { address: id, seed: id, retired, lite: false, depth: false, salt: "raster" } as const;
  const [back, mask, ink] = await Promise.all([
    svgPng(sigilMarkup({ ...base, part: "back" }), width, height),
    svgPng(sigilMarkup({ ...base, part: "mask" }), width, height),
    svgPng(sigilMarkup({ ...base, part: "ink" }), width, height),
  ]);
  const tex = await sharp(path.join(process.cwd(), "public", "sigils", `${choice.material}.webp`))
    .resize(width, height, { fit: "cover" })
    .png()
    .toBuffer();
  const masked = await sharp(tex).ensureAlpha().composite([{ input: mask, blend: "dest-in" }]).png().toBuffer();
  const webp = await sharp(back)
    .composite([
      { input: masked, blend: "over" },
      { input: ink, blend: "over" },
    ])
    .webp({ quality: 76 })
    .toBuffer();
  cache.set(key, webp);
  return webp;
}
