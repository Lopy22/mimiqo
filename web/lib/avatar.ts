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

/** Same packing as Mimiq.sol: keccak256(abi.encodePacked("ECHOES.seed.v1", uint256(uint160(holder)))). The seed text stays so each wallet keeps the same rings and colors. */
export function traitsFromAddress(address: string): EchoTraits | null {
  if (!/^0x[a-fA-F0-9]{40}$/.test(address)) return null;
  const prefix = new TextEncoder().encode("ECHOES.seed.v1");
  const id = new Uint8Array(32);
  let n = BigInt(address);
  for (let i = 31; i >= 0; i -= 1) {
    id[i] = Number(n & BigInt(255));
    n >>= BigInt(8);
  }
  const packed = new Uint8Array(prefix.length + 32);
  packed.set(prefix, 0);
  packed.set(id, prefix.length);
  const seed = BigInt(`0x${keccak256(packed)}`);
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
