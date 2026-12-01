export function Meter({
  label,
  value,
  caption,
  tone,
}: {
  label: string;
  value: number;
  caption: string;
  tone: "lime" | "cyan" | "danger";
}) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3 text-[11px] tracking-[0.16em] text-muted-foreground uppercase">
        <span>{label}</span>
        <span className="tracking-normal text-foreground normal-case">{caption}</span>
      </div>
      <div className="led-track" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={`${label}: ${caption}`}>
        {Array.from({ length: 12 }, (_, index) => (
          <i key={index} data-on={index < Math.round((pct / 100) * 12)} data-tone={tone} />
        ))}
      </div>
    </div>
  );
}
