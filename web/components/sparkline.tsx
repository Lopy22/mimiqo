export function Sparkline({ seed, hot }: { seed: string; hot?: boolean }) {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) hash = Math.imul(hash ^ seed.charCodeAt(i), 16777619);
  const points: string[] = [];
  let y = 14;
  for (let i = 0; i < 18; i += 1) {
    hash = Math.imul(hash, 1664525) + 1013904223;
    y = Math.max(3, Math.min(21, y + ((hash >>> 0) % 9) - 4));
    points.push(`${i * 5},${y}`);
  }
  return (
    <svg viewBox="0 0 85 24" className="h-6 w-[5.5rem] shrink-0" aria-hidden>
      <polyline
        points={points.join(" ")}
        fill="none"
        stroke={hot ? "#d6ff4a" : "#3de0ff"}
        strokeWidth="1.6"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}
