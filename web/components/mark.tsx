import { traitsFromAddress } from "@/lib/avatar";

export function Mark({ address, color, size = 168 }: { address: string; color: string; size?: number }) {
  const traits = traitsFromAddress(address);
  const rings = Math.min(traits?.rings ?? 4, 5);
  const turn = traits?.bearing ?? 18;
  const id = `mark-${address.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 12)}`;
  return (
    <svg className="mark" width={size} height={size} viewBox="0 0 160 160" aria-hidden>
      <defs>
        <linearGradient id={id} x1="18" y1="12" x2="142" y2="148" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#f7fffc" />
          <stop offset="0.42" stopColor={color} />
          <stop offset="1" stopColor={color} stopOpacity="0.28" />
        </linearGradient>
      </defs>
      <circle cx="80" cy="80" r="58" fill="none" stroke={`url(#${id})`} strokeOpacity="0.35" />
      <g transform={`rotate(${turn} 80 80)`} fill="none" stroke={`url(#${id})`} strokeLinecap="round">
        {Array.from({ length: rings }, (_, index) => {
          const radius = 18 + index * 12;
          return (
            <path
              key={radius}
              d={`M80 ${80 - radius} A ${radius} ${radius} 0 0 1 ${80 + radius} 80`}
              strokeWidth={index === rings - 1 ? 2.2 : 1.3}
              strokeOpacity={0.35 + index * 0.15}
            />
          );
        })}
        <path d="M80 22 V80" strokeWidth="1.6" />
        <circle cx="80" cy="80" r="3.2" fill={color} stroke="none" />
      </g>
      <circle cx="80" cy="22" r="2" fill={color} />
    </svg>
  );
}
