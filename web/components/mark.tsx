import { traitsFromAddress } from "@/lib/avatar";

export function Mark({ address, color, size = 72 }: { address: string; color: string; size?: number }) {
  const traits = traitsFromAddress(address);
  const rings = traits?.rings ?? 3;
  const turn = traits?.bearing ?? 24;
  return (
    <svg className="mark" width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <rect x="5.5" y="5.5" width="53" height="53" rx="2" fill="none" stroke={color} strokeOpacity="0.35" />
      <g transform={`rotate(${turn} 32 32)`}>
        {Array.from({ length: Math.min(rings, 4) }, (_, index) => {
          const radius = 8 + index * 5;
          return (
            <path
              key={radius}
              d={`M32 ${32 - radius} A ${radius} ${radius} 0 0 1 ${32 + radius} 32`}
              fill="none"
              stroke={color}
              strokeWidth="1.4"
              strokeOpacity={index === Math.min(rings, 4) - 1 ? 1 : 0.4}
            />
          );
        })}
        <line x1="32" y1="32" x2="32" y2="14" stroke={color} strokeWidth="1.4" />
      </g>
      <rect x="30.5" y="30.5" width="3" height="3" fill={color} />
    </svg>
  );
}
