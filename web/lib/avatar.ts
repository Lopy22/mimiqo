import { keccak256 } from "js-sha3";

const GLYPHS = ["ae", "io", "ou", "ea", "th", "sh", "ny", "ka", "ri", "om", "lu", "va", "se", "no", "qi", "yx"] as const;
const TIDES = ["Still", "Pulling", "Storm", "Glass"] as const;
const SIGNALS = [
  { name: "Lime", hex: "#d6ff4a" },
  { name: "Amber", hex: "#ffb020" },
  { name: "Violet", hex: "#c9a6ff" },
  { name: "Foam", hex: "#f4fff8" },
] as const;

export type EchoTraits = {
  rings: number;
  tide: (typeof TIDES)[number];
  signal: (typeof SIGNALS)[number]["name"];
  hex: string;
  bearing: number;
  glyph: string;
};

function packedSeed(word: string): bigint | null {
  const hex = word.replace(/^0x/i, "");
  if (!/^[0-9a-fA-F]+$/.test(hex) || hex.length === 0 || hex.length > 64) return null;
  const padded = hex.padStart(64, "0");
  const id = new Uint8Array(32);
  for (let i = 0; i < 32; i += 1) id[i] = Number.parseInt(padded.slice(i * 2, i * 2 + 2), 16);
  const prefix = new TextEncoder().encode("ECHOES.seed.v1");
  const packed = new Uint8Array(prefix.length + 32);
  packed.set(prefix, 0);
  packed.set(id, prefix.length);
  return BigInt(`0x${keccak256(packed)}`);
}

/** Same packing as Mimiq.sol: keccak256(abi.encodePacked("ECHOES.seed.v1", uint256(uint160(holder)))). The seed text stays so each wallet keeps the same rings and colors. */
export function seedOf(address: string): bigint | null {
  if (!/^0x[a-fA-F0-9]{40}$/.test(address)) return null;
  return packedSeed(address);
}

/**
 * Index in `0 .. count-1`, each value equally likely.
 * A fresh keccak per label keeps traits independent. Values that would bias a plain modulo are rejected.
 */
export function uniformIndex(address: string, label: string, count: number): number {
  const seed = packedSeed(address);
  if (seed === null || count <= 1) return 0;
  const span = BigInt(1) << BigInt(256);
  const limit = (span / BigInt(count)) * BigInt(count);
  let digest = seed;
  for (let round = 0; round < 4; round += 1) {
    const tag = new TextEncoder().encode(`MIMIQ.trait.v1:${label}:${round}:`);
    const body = new Uint8Array(32);
    let rest = digest;
    for (let i = 31; i >= 0; i -= 1) {
      body[i] = Number(rest & BigInt(255));
      rest >>= BigInt(8);
    }
    const packed = new Uint8Array(tag.length + 32);
    packed.set(tag, 0);
    packed.set(body, tag.length);
    digest = BigInt(`0x${keccak256(packed)}`);
    if (digest < limit) return Number(digest % BigInt(count));
  }
  return Number(digest % BigInt(count));
}

export function traitsFromAddress(address: string): EchoTraits | null {
  const seed = seedOf(address);
  if (seed === null) return null;
  const signal = SIGNALS[Number((seed >> BigInt(16)) % BigInt(4))];
  return {
    rings: Number(seed % BigInt(5)) + 2,
    tide: TIDES[Number((seed >> BigInt(8)) % BigInt(4))],
    signal: signal.name,
    hex: signal.hex,
    bearing: Number((seed >> BigInt(24)) % BigInt(360)),
    glyph: GLYPHS[Number((seed >> BigInt(40)) % BigInt(16))],
  };
}

export function hypeFill(label: string, cap = 10): number {
  const value = Number.parseFloat(label);
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value / cap));
}
