import { uniformIndex } from "@/lib/avatar";

export type Accessory = "headset" | "visor" | "tie" | "monocle" | "shades";
export type Suit = "lapel" | "tie" | "turtleneck" | "jacket";
export type Beard = "none" | "mustache" | "beard" | "goatee";
export type Expression = "neutral" | "smirk" | "confident";
export type Emblem = "herald" | "oracle" | "strategos" | "leviathan" | "lethe";
export type MaterialSlug = "bronze" | "silver" | "gold" | "platinum" | "diamond" | "legend";

export type Broker = {
  callSign: string;
  archetype: string;
  slug: Emblem;
  material: string;
  materialSlug: MaterialSlug;
  materialColor: string;
  persona: string;
  emblem: Emblem;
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

const ARCHETYPES: { name: string; slug: Emblem; persona: string }[] = [
  { name: "Herald", slug: "herald", persona: "Takes the first clean print." },
  { name: "Oracle", slug: "oracle", persona: "Waits until the fee looks normal." },
  { name: "Strategos", slug: "strategos", persona: "Fades the opening rush." },
  { name: "Leviathan", slug: "leviathan", persona: "Copies size, not noise." },
  { name: "Lethe", slug: "lethe", persona: "Works the quiet hours." },
];

const MATERIALS: { name: string; slug: MaterialSlug; color: string }[] = [
  { name: "Bronze", slug: "bronze", color: "#e0a070" },
  { name: "Silver", slug: "silver", color: "#d5deea" },
  { name: "Gold", slug: "gold", color: "#ffd56a" },
  { name: "Platinum", slug: "platinum", color: "#d6ff4a" },
  { name: "Diamond", slug: "diamond", color: "#9be7ff" },
  { name: "Legend", slug: "legend", color: "#ffe38a" },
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
const BEARDS: Beard[] = ["none", "mustache", "beard", "goatee"];
const MOUTHS: Expression[] = ["neutral", "smirk", "confident"];
const SUITS: Suit[] = ["lapel", "tie", "turtleneck", "jacket"];
const ACCESSORIES: Accessory[] = ["headset", "visor", "tie", "monocle", "shades"];

function pick<T>(address: string, label: string, values: readonly T[]): T {
  return values[uniformIndex(address, label, values.length)];
}

export function callSign(address: string): string {
  const hex = address.replace(/^0x/i, "").replace(/[^a-fA-F0-9]/g, "");
  return `MQ-${(hex.slice(0, 4) || "0000").toUpperCase()}`;
}

/** Every trait is its own uniform draw. Nothing is rarer than anything else. */
export function brokerOf(address: string): Broker {
  const archetype = pick(address, "envoy", ARCHETYPES);
  const material = pick(address, "material", MATERIALS);
  const skin = pick(address, "skin", SKIN);
  return {
    callSign: callSign(address),
    archetype: archetype.name,
    slug: archetype.slug,
    material: material.name,
    materialSlug: material.slug,
    materialColor: material.color,
    persona: archetype.persona,
    emblem: archetype.slug,
    face: uniformIndex(address, "face", 5),
    hair: uniformIndex(address, "hair", 6),
    eyes: uniformIndex(address, "eyes", 4),
    collar: uniformIndex(address, "collar", 4),
    beard: pick(address, "beard", BEARDS),
    expression: pick(address, "expression", MOUTHS),
    suit: pick(address, "suit", SUITS),
    skin: skin.base,
    shade: skin.shade,
    hairColor: pick(address, "hairColor", HAIR),
    accessory: pick(address, "accessory", ACCESSORIES),
    earpiece: uniformIndex(address, "earpiece", 2) === 1,
    glasses: uniformIndex(address, "glasses", 2) === 1,
    speed: 38 + uniformIndex(address, "speed", 58),
    nerve: 38 + uniformIndex(address, "nerve", 58),
    discipline: 38 + uniformIndex(address, "discipline", 58),
  };
}

/** Base body. One file per envoy and metal: `/brokers/herald-bronze.webp`. */
export function portraitSrc(broker: Broker): string {
  return `/brokers/${broker.slug}-${broker.materialSlug}.webp`;
}

/** Transparent layers, painted bottom to top, once the art is in `public/brokers/layers`. */
export function plannedOverlays(broker: Broker): string[] {
  return [
    `/brokers/layers/suit-${broker.suit}.webp`,
    `/brokers/layers/hair-${broker.hair}.webp`,
    `/brokers/layers/beard-${broker.beard}.webp`,
    `/brokers/layers/accessory-${broker.accessory}.webp`,
  ];
}

const SHIP_OVERLAYS = false;

/** The card loads the base body only, until the transparent layers are actually in the folder. */
export function portraitOverlays(broker: Broker): string[] {
  return SHIP_OVERLAYS ? plannedOverlays(broker) : [];
}
