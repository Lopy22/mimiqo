import { traitsFromAddress } from "@/lib/avatar";

export type Accessory = "headset" | "visor" | "tie" | "monocle" | "shades";

export type Broker = {
  callSign: string;
  archetype: string;
  persona: string;
  face: number;
  hair: number;
  eyes: number;
  collar: number;
  skin: string;
  hairColor: string;
  accessory: Accessory;
};

const ARCHETYPES: { name: string; persona: string; accessory: Accessory }[] = [
  { name: "The Scout", persona: "Takes the first clean print.", accessory: "visor" },
  { name: "The Analyst", persona: "Waits until the fee looks normal.", accessory: "monocle" },
  { name: "The Whale Shadow", persona: "Copies size, not noise.", accessory: "shades" },
  { name: "The Contrarian", persona: "Fades the opening rush.", accessory: "tie" },
  { name: "The Night Desk", persona: "Works the quiet hours.", accessory: "headset" },
];

const SKIN = ["#f3d5b8", "#e4b48a", "#c68642", "#8d5524", "#5a3318", "#3d2914"];
const HAIR = ["#1c1a19", "#3d2b22", "#6a4a32", "#b7a38e", "#243044", "#101418"];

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

export function brokerOf(address: string): Broker {
  const mix = mixAddress(address);
  const archetype = ARCHETYPES[mix % ARCHETYPES.length];
  return {
    callSign: callSign(address),
    archetype: archetype.name,
    persona: archetype.persona,
    face: (mix >>> 8) % 5,
    hair: (mix >>> 3) % 6,
    eyes: (mix >>> 6) % 4,
    collar: (mix >>> 11) % 4,
    skin: SKIN[(mix >>> 13) % SKIN.length],
    hairColor: HAIR[(mix >>> 16) % HAIR.length],
    accessory: archetype.accessory,
  };
}
