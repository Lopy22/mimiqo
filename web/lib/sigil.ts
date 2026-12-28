import { uniformIndex } from "@/lib/avatar";
import { brokerOf, type MaterialSlug } from "@/lib/broker";

export type Outline = "shield" | "oval" | "diamond" | "crest" | "kite";
export type Pattern = "arcs" | "waves" | "chevrons" | "rings" | "lattice";
export type VisorKind = "slit" | "twin" | "arc";

const OUTLINES: Outline[] = ["shield", "oval", "diamond", "crest", "kite"];
const PATTERNS: Pattern[] = ["arcs", "waves", "chevrons", "rings", "lattice"];
const VISORS: VisorKind[] = ["slit", "twin", "arc"];

type Ink = { core: string; mid: string; deep: string; rim: string };

const INK: Record<MaterialSlug | "retired", Ink> = {
  bronze: { core: "#d8fff8", mid: "#1fbfae", deep: "#06241f", rim: "#e4c2a2" },
  silver: { core: "#f3fffe", mid: "#5aefe4", deep: "#0b2422", rim: "#f7f8fb" },
  gold: { core: "#fff6d4", mid: "#e2b34a", deep: "#2a2112", rim: "#f4e0b0" },
  platinum: { core: "#f7fffe", mid: "#b9fff2", deep: "#102826", rim: "#eef4f7" },
  diamond: { core: "#ffffff", mid: "#6ef3ff", deep: "#06282e", rim: "#e7fbff" },
  legend: { core: "#fff8e6", mid: "#46f0e4", deep: "#10241e", rim: "#f6e2a6" },
  retired: { core: "#2c302c", mid: "#1a1e1c", deep: "#0c0e0c", rim: "#9a9d96" },
};

export type SigilOptions = {
  address: string;
  retired?: boolean;
  /** Public path or data URI for the material swatch. */
  textureHref?: string;
  /** Token id, when it is not the holder address. A later life has its own mask. */
  seed?: string;
  /** Drop shadow. Off for the small tape marks. */
  depth?: boolean;
  /** Small tape mark: same geometry, fewer painted layers. */
  lite?: boolean;
  /** Which layer to emit. `all` is the page drawing. The others build the small raster. */
  part?: "all" | "back" | "mask" | "ink";
  /** Keeps clip ids unique when the same wallet appears twice on a page. */
  salt?: string;
};

export function sigilChoice(address: string, retired = false) {
  const broker = brokerOf(address);
  return {
    outline: OUTLINES[uniformIndex(address, "outline", OUTLINES.length)],
    pattern: PATTERNS[uniformIndex(address, "pattern", PATTERNS.length)],
    visor: VISORS[uniformIndex(address, "visor", VISORS.length)],
    material: (retired ? "retired" : broker.materialSlug) as MaterialSlug | "retired",
    metal: broker.materialSlug,
  };
}

function outlinePath(kind: Outline): string {
  if (kind === "oval") {
    return "M200 46C118 46 64 118 72 198C82 292 132 372 200 430C268 372 318 292 328 198C336 118 282 46 200 46Z";
  }
  if (kind === "diamond") {
    return "M200 28L262 86L332 176L304 214L200 432L96 214L68 176L138 86Z";
  }
  if (kind === "crest") {
    return "M86 78H314C324 78 336 96 332 156C326 214 294 312 200 428C106 312 74 214 68 156C64 96 76 78 86 78Z";
  }
  if (kind === "kite") {
    return "M200 34C156 96 112 156 120 206C130 276 158 356 200 432C242 356 270 276 280 206C288 156 244 96 200 34Z";
  }
  // Shield / teardrop. Round crown, side bites, long point. Matches the approved mask.
  return "M200 46C124 46 70 108 74 176L104 198L78 228C104 300 146 368 200 428C254 368 296 300 322 228L296 198L326 176C330 108 276 46 200 46Z";
}

function patternPaths(kind: Pattern): string[] {
  if (kind === "waves") {
    return [
      "M96 146Q148 118 200 146T304 146",
      "M100 184Q150 156 200 184T300 184",
      "M108 222Q154 196 200 222T292 222",
      "M132 268L200 312L268 268",
      "M146 318L200 358L254 318",
    ];
  }
  if (kind === "chevrons") {
    return [
      "M200 96L200 378",
      "M124 150L200 112L276 150",
      "M112 206L200 248L288 206",
      "M122 268L200 318L278 268",
      "M140 332L200 372L260 332",
    ];
  }
  if (kind === "rings") {
    return [
      "M92 196A108 96 0 1 1 308 196",
      "M118 196A82 72 0 1 1 282 196",
      "M144 196A56 48 0 1 1 256 196",
      "M128 250L200 300L272 250",
      "M146 312L200 352L254 312",
    ];
  }
  if (kind === "lattice") {
    return [
      "M200 88L200 390",
      "M128 140L272 230",
      "M272 140L128 230",
      "M118 210L282 330",
      "M282 210L118 330",
      "M140 300L260 390",
      "M260 300L140 390",
    ];
  }
  // Nested arcs over chevrons. This is the approved 5a pattern.
  return [
    "M78 188A122 108 0 0 1 322 188",
    "M104 186A96 82 0 0 1 296 186",
    "M130 184A70 58 0 0 1 270 184",
    "M116 200L92 262",
    "M284 200L308 262",
    "M112 228L200 276L288 228",
    "M124 270L200 326L276 270",
    "M138 318L200 372L262 318",
    "M160 374L200 404L240 374",
  ];
}

function visorPaths(kind: VisorKind): { fill: string; extra: string[] } {
  if (kind === "twin") {
    return {
      fill: "M128 190C146 176 176 176 188 190C176 202 146 202 128 190Z M212 190C230 176 260 176 272 190C260 202 230 202 212 190Z",
      extra: [],
    };
  }
  if (kind === "arc") {
    return {
      fill: "",
      extra: ["M126 196Q200 168 274 196"],
    };
  }
  return {
    fill: "M108 198C154 170 246 170 292 198C246 226 154 226 108 198Z",
    extra: [],
  };
}

function cracks(): string[] {
  return [
    "M158 92L170 150L154 214L176 286L160 360",
    "M246 86L232 148L254 220L228 300L244 372",
    "M126 206L188 196L230 214L292 198",
  ];
}

function wreath(): string {
  const leaf = "M0-16C9-7 8 7 0 18C-8 7-9-7 0-16Z";
  const parts: string[] = [];
  for (const sign of [-1, 1]) {
    for (const band of [176, 156]) {
      const count = band === 176 ? 13 : 9;
      for (let i = 0; i < count; i += 1) {
        const t = i / (count - 1);
        const a = -1.15 + t * 2.3;
        const x = 200 + sign * Math.cos(a) * band;
        const y = 224 + Math.sin(a) * (band * 0.98);
        const rot = (Math.atan2(Math.cos(a) * sign, -Math.sin(a)) * 180) / Math.PI;
        const scale = band === 176 ? 1 : 0.72;
        const where = `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${rot.toFixed(1)}) scale(${scale})`;
        parts.push(`<path d="${leaf}" transform="${where}" fill="#e7c56a" stroke="#fff3c8" stroke-width="0.7"/>`);
      }
    }
  }
  return parts.join("");
}

function sparks(address: string): string {
  const dots: string[] = [];
  for (let i = 0; i < 10; i += 1) {
    const x = 36 + uniformIndex(address, `spark-x-${i}`, 328);
    const y = 28 + uniformIndex(address, `spark-y-${i}`, 400);
    const r = 0.8 + (uniformIndex(address, `spark-r-${i}`, 3) * 0.45);
    dots.push(`<circle cx="${x}" cy="${y}" r="${r.toFixed(2)}" fill="#ffe7a6" fill-opacity="0.8"/>`);
  }
  return dots.join("");
}

function facets(): string {
  return [
    `<polygon points="200,48 262,96 200,150" fill="#ffffff" fill-opacity="0.2"/>`,
    `<polygon points="200,48 138,96 200,150" fill="#9eefff" fill-opacity="0.12"/>`,
    `<polygon points="96,210 200,168 200,300" fill="#ffffff" fill-opacity="0.1"/>`,
    `<polygon points="304,210 200,168 200,300" fill="#d8fbff" fill-opacity="0.14"/>`,
    `<polygon points="200,300 168,360 232,360" fill="#ffffff" fill-opacity="0.16"/>`,
  ].join("");
}

function grooves(paths: string[], ink: Ink, retired: boolean, heavy: boolean): string {
  return paths.map((d) => {
    const cap = `stroke-linecap="round" stroke-linejoin="round"`;
    if (retired) {
      return `<path d="${d}" fill="none" stroke="#141614" stroke-width="9" ${cap}/><path d="${d}" fill="none" stroke="#6d716c" stroke-width="1.15" ${cap}/>`;
    }
    if (!heavy) {
      return `<path d="${d}" fill="none" stroke="${ink.deep}" stroke-width="7" ${cap}/><path d="${d}" fill="none" stroke="${ink.mid}" stroke-width="1.7" ${cap}/>`;
    }
    return `<path d="${d}" fill="none" stroke="${ink.deep}" stroke-width="11" ${cap}/><path d="${d}" fill="none" stroke="${ink.mid}" stroke-width="2.15" ${cap}/><path d="${d}" fill="none" stroke="${ink.core}" stroke-width="0.7" ${cap}/>`;
  }).join("");
}

/** Deterministic sigil markup. The same address always returns the same drawing. */
export function sigilMarkup(options: SigilOptions): string {
  const retired = Boolean(options.retired);
  const choice = sigilChoice(options.seed ?? options.address, retired);
  const ink = INK[choice.material];
  const id = `s${options.address.replace(/[^a-fA-F0-9]/g, "").slice(0, 8).toLowerCase()}${(options.salt ?? "0").replace(/[^a-zA-Z0-9]/g, "").slice(0, 12)}${retired ? "d" : "a"}`;
  const cut = outlinePath(choice.outline);
  const lite = Boolean(options.lite);
  const heavy = options.depth !== false && !lite;
  const href = options.textureHref ?? `/sigils/${choice.material}.webp`;
  const visor = visorPaths(choice.visor);
  const lines = patternPaths(choice.pattern);
  const legend = choice.metal === "legend" && !retired && !lite;
  const crystal = choice.material === "diamond" && options.part !== "mask" && options.part !== "back";
  const part = options.part ?? "all";

  const filter = heavy && part === "all"
    ? `<filter id="${id}f" x="-18%" y="-14%" width="136%" height="140%"><feDropShadow dx="0" dy="8" stdDeviation="7" flood-color="#010806" flood-opacity="0.55"/></filter>`
    : "";

  const visorDraw = retired
    ? `${visor.fill ? `<path d="${visor.fill}" fill="#101412"/>` : ""}<path d="${visor.extra[0] ?? visor.fill}" fill="none" stroke="#2a2e2a" stroke-width="3" stroke-linecap="round"/>`
    : `${visor.fill ? `<path d="${visor.fill}" fill="url(#${id}v)"/>` : ""}${visor.extra.map((d) => `<path d="${d}" fill="none" stroke="${ink.deep}" stroke-width="8" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${ink.mid}" stroke-width="3.4" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${ink.core}" stroke-width="1.2" stroke-linecap="round"/>`).join("")}`;

  const back = `<rect width="400" height="460" fill="#031811"/>
  ${lite ? "" : `<circle cx="200" cy="214" r="132" fill="none" stroke="#1c6d62" stroke-opacity="0.22"/>
  <circle cx="200" cy="214" r="172" fill="none" stroke="#1c6d62" stroke-opacity="0.14"/>
  <circle cx="200" cy="214" r="210" fill="none" stroke="#1c6d62" stroke-opacity="0.08"/>`}
  ${legend ? sparks(options.address) : ""}`;

  const inkLayer = `<g>
    <g clip-path="url(#${id}c)">
      <rect x="40" y="20" width="320" height="420" fill="url(#${id}s)"/>
      ${crystal ? facets() : ""}
      ${grooves(lines, ink, retired, true)}
      ${visorDraw}
      ${!retired && choice.visor === "slit" ? `<ellipse cx="200" cy="198" rx="34" ry="3.2" fill="#ffffff" fill-opacity="0.92"/>` : ""}
      ${retired ? `<path d="M116 198C156 174 244 174 284 198C244 220 156 220 116 198Z" fill="#0b0e0c"/>` : ""}
      ${retired ? cracks().map((d) => `<path d="${d}" fill="none" stroke="#0c0e0c" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>`).join("") : ""}
    </g>
    <path d="${cut}" fill="none" stroke="url(#${id}r)" stroke-width="3.4"/>
    <path d="${cut}" fill="none" stroke="#ffffff" stroke-opacity="${retired ? "0.12" : "0.38"}" stroke-width="1.15"/>
  </g>
  ${legend ? wreath() : ""}`;

  const body = part === "mask"
    ? `<path d="${cut}" fill="#ffffff"/>`
    : part === "back"
      ? back
      : part === "ink"
        ? inkLayer
        : `${back}
  <g ${heavy ? `filter="url(#${id}f)"` : ""}>
    <g clip-path="url(#${id}c)">
      <rect x="40" y="20" width="320" height="420" fill="${lite ? ink.rim : `url(#${id}p)`}"/>
      ${lite ? "" : `<rect x="40" y="20" width="320" height="420" fill="url(#${id}s)"/>`}
      ${crystal ? facets() : ""}
      ${grooves(lines, ink, retired, heavy)}
      ${visorDraw}
      ${!retired && choice.visor === "slit" ? `<ellipse cx="200" cy="198" rx="34" ry="3.2" fill="#ffffff" fill-opacity="0.92"/>` : ""}
      ${retired ? `<path d="M116 198C156 174 244 174 284 198C244 220 156 220 116 198Z" fill="#0b0e0c"/>` : ""}
      ${retired ? cracks().map((d) => `<path d="${d}" fill="none" stroke="#0c0e0c" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>`).join("") : ""}
    </g>
    <path d="${cut}" fill="none" stroke="url(#${id}r)" stroke-width="3.4"/>
    <path d="${cut}" fill="none" stroke="#ffffff" stroke-opacity="${retired ? "0.12" : "0.38"}" stroke-width="1.15"/>
  </g>
  ${legend ? wreath() : ""}`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="460" viewBox="0 0 400 460" role="img" aria-label="${retired ? "Dead Mimiq sigil" : "Mimiq sigil"}">
  <defs>
    ${filter}
    <clipPath id="${id}c"><path d="${cut}"/></clipPath>
    ${part === "all" && !lite ? `<pattern id="${id}p" patternUnits="userSpaceOnUse" x="50" y="36" width="300" height="390">
      <image href="${href}" x="0" y="0" width="300" height="390" preserveAspectRatio="xMidYMid slice"/>
    </pattern>` : ""}
    <radialGradient id="${id}s" cx="50%" cy="40%" r="68%">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="${retired ? "0.05" : "0.22"}"/>
      <stop offset="58%" stop-color="#000000" stop-opacity="0"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="${retired ? "0.35" : "0.5"}"/>
    </radialGradient>
    <linearGradient id="${id}r" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${ink.rim}"/>
      <stop offset="48%" stop-color="${retired ? "#5c615c" : ink.mid}" stop-opacity="0.55"/>
      <stop offset="100%" stop-color="#04110e"/>
    </linearGradient>
    <radialGradient id="${id}v" cx="50%" cy="50%" r="55%">
      <stop offset="0%" stop-color="${ink.core}"/>
      <stop offset="42%" stop-color="${ink.mid}"/>
      <stop offset="100%" stop-color="${ink.deep}"/>
    </radialGradient>
  </defs>
  ${body}
</svg>`;
}
