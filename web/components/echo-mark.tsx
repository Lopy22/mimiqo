import { traitsFromAddress } from "@/lib/avatar";

export function EchoMark({ address, alive = true }: { address: string; alive?: boolean }) {
  const traits = traitsFromAddress(address);
  if (!traits) {
    return <div className="grid aspect-square place-items-center bg-[#071018] text-xs text-muted-foreground">No mark</div>;
  }
  const rings = Array.from({ length: traits.rings }, (_, i) => 40 + i * 26);
  return (
    <svg viewBox="0 0 400 400" role="img" aria-label={`${traits.signal} Mimiq, tide ${traits.tide}, bearing ${traits.bearing}`} className={alive ? "h-full w-full" : "h-full w-full saturate-50"}>
      <rect width="400" height="400" fill="#071018" />
      <g className="echo-spin">
        {rings.map((radius, index) => (
          <circle
            key={radius}
            cx="200"
            cy="200"
            r={radius}
            fill="none"
            stroke={traits.hex}
            strokeOpacity={index === rings.length - 1 ? 1 : 0.35}
            strokeWidth="2"
          />
        ))}
      </g>
      <circle cx="200" cy="200" r="7" fill={traits.hex} />
      <text x="200" y="248" textAnchor="middle" fontFamily="ui-monospace, monospace" fontSize="22" fill={traits.hex}>
        {traits.glyph}
      </text>
      <text x="24" y="372" fontFamily="ui-monospace, monospace" fontSize="14" letterSpacing="2" fill="#d5e6da">
        MIMQ {traits.bearing}
      </text>
    </svg>
  );
}
