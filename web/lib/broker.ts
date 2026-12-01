import { traitsFromAddress } from "@/lib/avatar";

export type Accessory = "headset" | "visor" | "tie" | "monocle" | "shades";
export type Suit = "lapel" | "tie" | "turtleneck" | "jacket";
export type Beard = "none" | "mustache" | "beard" | "goatee";
export type Expression = "neutral" | "smirk" | "confident";

/** How many illustrated files exist for one archetype: `/brokers/<slug>-<variant>.webp`. */
export const PORTRAIT_VARIANTS = 3;

export type Broker = {
  callSign: string;
  archetype: string;
  slug: string;
  variant: number;
  persona: string;
  emblem: "scout" | "analyst" | "whale" | "contrarian" | "night";
  face: number;
  hair: number;
  eyes: number;
  collar: number;
  beard: Beard;
  expression: Expression;
  suit: Suit;
  skin: string;
  shade: string;
  hairColor: string;
  accessory: Accessory;
  earpiece: boolean;
  glasses: boolean;
  speed: number;
  nerve: number;
  discipline: number;
};

const ARCHETYPES: { name: string; slug: string; persona: string; accessory: Accessory }[] = [
  { name: "The Scout", slug: "scout", persona: "Takes the first clean print.", accessory: "visor" },
  { name: "The Analyst", slug: "analyst", persona: "Waits until the fee looks normal.", accessory: "monocle" },
  { name: "The Whale Shadow", slug: "whale", persona: "Copies size, not noise.", accessory: "shades" },
  { name: "The Contrarian", slug: "contrarian", persona: "Fades the opening rush.", accessory: "tie" },
  { name: "The Night Desk", slug: "night", persona: "Works the quiet hours.", accessory: "headset" },
];

const SKIN: { base: string; shade: string }[] = [
  { base: "#f3d5b8", shade: "#d7ae86" },
  { base: "#e7b98a", shade: "#c48d5c" },
  { base: "#c68642", shade: "#9a5e2a" },
  { base: "#a86b3c", shade: "#7c4a24" },
  { base: "#8d5524", shade: "#653812" },
  { base: "#5c3a22", shade: "#3e2414" },
  { base: "#3d2918", shade: "#26180e" },
];
const HAIR = ["#161412", "#3b2a22", "#6d4c32", "#c2b09a", "#2a3344", "#0e1216", "#8a3b2a"];

export function callSign(address: string): string {
  const hex = address.replace(/^0x/i, "").replace(/[^a-fA-F0-9]/g, "");
  return `MQ-${(hex.slice(0, 4) || "0000").toUpperCase()}`;
}

function mixAddress(address: string): number {
  const traits = traitsFromAddress(address);
  let mix = 0;
  const hex = address.slice(2);
  for (let index = 0; index < hex.length; index += 1) {
    mix = (Math.imul(mix, 33) + Number.parseInt(hex[index], 16)) >>> 0;
  }
  const bearing = traits?.bearing ?? 0;
  const rings = traits?.rings ?? 2;
  const glyph = traits?.glyph.charCodeAt(0) ?? 1;
  return (mix ^ Math.imul(bearing, 131) ^ Math.imul(rings, 17) ^ glyph) >>> 0;
}

const BEARDS: Beard[] = ["none", "mustache", "beard", "goatee"];
const MOUTHS: Expression[] = ["neutral", "smirk", "confident"];
const SUITS: Suit[] = ["lapel", "tie", "turtleneck", "jacket"];
const EMBLEMS = ["scout", "analyst", "whale", "contrarian", "night"] as const;

function stat(mix: number, shift: number): number {
  return 38 + ((mix >>> shift) % 58);
}

export function brokerOf(address: string): Broker {
  const mix = mixAddress(address);
  const archetype = ARCHETYPES[mix % ARCHETYPES.length];
  const hair = (mix >>> 3) % 6;
  let beard = BEARDS[(mix >>> 7) % BEARDS.length];
  if (hair === 5 && beard === "none") beard = "beard";
  const skin = SKIN[(mix >>> 13) % SKIN.length];
  return {
    callSign: callSign(address),
    archetype: archetype.name,
    slug: archetype.slug,
    variant: 1 + ((mix >>> 24) % PORTRAIT_VARIANTS),
    persona: archetype.persona,
    emblem: EMBLEMS[mix % EMBLEMS.length],
    face: (mix >>> 8) % 5,
    hair,
    eyes: (mix >>> 6) % 4,
    collar: (mix >>> 11) % 4,
    beard,
    expression: MOUTHS[(mix >>> 15) % MOUTHS.length],
    suit: SUITS[(mix >>> 18) % SUITS.length],
    skin: skin.base,
    shade: skin.shade,
    hairColor: HAIR[(mix >>> 16) % HAIR.length],
    accessory: archetype.accessory,
    earpiece: (mix >>> 21) % 3 === 0,
    glasses: archetype.accessory !== "shades" && archetype.accessory !== "visor" && (mix >>> 22) % 2 === 0,
    speed: stat(mix, 4),
    nerve: stat(mix, 9),
    discipline: stat(mix, 14),
  };
}

/** Public path for the illustrated portrait. The wallet seed already chose `variant`. */
export function portraitSrc(broker: Broker): string {
  return `/brokers/${broker.slug}-${broker.variant}.webp`;
}
