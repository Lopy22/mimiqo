import { PortraitImage } from "@/components/portrait-image";
import { brokerOf, portraitOverlays, portraitSrc, type Expression } from "@/lib/broker";

const HEADS = [
  { rx: 34, ry: 40 },
  { rx: 38, ry: 36 },
  { rx: 31, ry: 42 },
  { rx: 40, ry: 37 },
  { rx: 33, ry: 41 },
];

function mouth(kind: Expression, cx: number, y: number) {
  if (kind === "smirk") {
    return <path d={`M${cx - 7} ${y} Q${cx + 1} ${y + 2} ${cx + 10} ${y - 4}`} fill="none" stroke="#3a2418" strokeWidth="1.6" strokeLinecap="round" />;
  }
  if (kind === "confident") {
    return <path d={`M${cx - 9} ${y} Q${cx} ${y + 6} ${cx + 9} ${y}`} fill="none" stroke="#3a2418" strokeWidth="1.8" strokeLinecap="round" />;
  }
  return <path d={`M${cx - 6} ${y} Q${cx} ${y + 3} ${cx + 6} ${y}`} fill="none" stroke="#3a2418" strokeWidth="1.6" strokeLinecap="round" />;
}

export function BrokerPortrait({
  address,
  tier,
  retired = false,
  size = 168,
  priority = false,
}: {
  address: string;
  tier: string;
  retired?: boolean;
  size?: number;
  priority?: boolean;
}) {
  const broker = brokerOf(address);
  const head = HEADS[broker.face];
  const width = size;
  const height = Math.round(size * 1.12);
  const cx = 100;
  const cy = 96;
  const top = cy - head.ry;
  const left = cx - head.rx;
  const right = cx + head.rx;
  const eyeY = cy - 6;
  const ink = "#24180f";
  const suit = broker.emblem === "lethe" ? "#141a24" : "#1c2836";
  const lapel = "#2c3c50";
  const shirt = "#e7eef2";
  return (
    <PortraitImage
      src={portraitSrc(broker)}
      alt={`${broker.callSign}, ${broker.archetype}`}
      width={width}
      height={height}
      priority={priority}
      retired={retired}
      overlays={portraitOverlays(broker)}
      fallback={
    <svg className={retired ? "broker is-retired" : "broker"} width={width} height={height} viewBox="0 0 200 214" role="img" aria-label={`${broker.callSign}, ${broker.archetype}`}>
      <circle cx="100" cy="100" r="78" fill={tier} fillOpacity={retired ? 0.08 : 0.16} />
      <circle cx="100" cy="100" r="78" fill="none" stroke={tier} strokeWidth="2.5" />
      <path d="M36 214c2-46 22-62 64-66 42 4 62 20 64 66" fill={suit} />
      {broker.suit !== "turtleneck" ? <path d="M86 150 L100 186 L114 150" fill={shirt} /> : null}
      {broker.suit === "turtleneck" ? <path d="M78 156h44v22c-8 8-36 8-44 0z" fill={lapel} /> : null}
      {broker.suit === "lapel" || broker.suit === "tie" || broker.suit === "jacket" ? (
        <>
          <path d="M74 152 L100 184 L88 152" fill={lapel} />
          <path d="M126 152 L100 184 L112 152" fill={lapel} />
        </>
      ) : null}
      {broker.suit === "tie" || broker.accessory === "tie" ? <path d="M96 168 l4 28 4-28z" fill={tier} /> : null}
      {broker.suit === "jacket" ? <rect x="58" y="168" width="12" height="8" rx="1.5" fill={tier} /> : null}
      <rect x={cx - 11} y={cy + head.ry - 14} width="22" height="22" rx="7" fill={broker.skin} />
      <ellipse cx={left + 1} cy={cy + 2} rx="6" ry="9" fill={broker.shade} />
      <ellipse cx={right - 1} cy={cy + 2} rx="6" ry="9" fill={broker.shade} />
      <ellipse cx={cx} cy={cy} rx={head.rx} ry={head.ry} fill={broker.skin} />
      <path d={`M${cx - 8} ${cy + head.ry - 18} Q${cx + 6} ${cy + head.ry - 6} ${cx + head.rx - 8} ${cy + 8} Q${cx + 10} ${cy + head.ry - 10} ${cx - 8} ${cy + head.ry - 18}`} fill={broker.shade} opacity="0.9" />
      <ellipse cx={cx + 14} cy={cy + 8} rx="9" ry="6" fill={broker.shade} opacity="0.55" />
      <path d={`M${cx - 1} ${cy - 8} l3.5 11 h-6.5 z`} fill={broker.shade} />
      <path d={`M${cx - 3} ${cy + 4} h6`} stroke={broker.shade} strokeWidth="1.4" strokeLinecap="round" />
      {broker.hair === 5 ? null : broker.hair === 1 ? (
        <g fill={broker.hairColor}>
          <circle cx={cx - 16} cy={top + 8} r="10" />
          <circle cx={cx} cy={top - 2} r="11" />
          <circle cx={cx + 16} cy={top + 8} r="10" />
          <circle cx={cx - 8} cy={top + 16} r="8" />
          <circle cx={cx + 8} cy={top + 16} r="8" />
        </g>
      ) : broker.hair === 2 ? (
        <path d={`M${left + 6} ${top + 16} Q${cx} ${top - 2} ${right - 6} ${top + 16} L${right - 8} ${top + 22} Q${cx} ${top + 8} ${left + 8} ${top + 22} Z`} fill={broker.hairColor} />
      ) : broker.hair === 4 ? (
        <>
          <path d={`M${left - 6} ${top + 20} q-10 40 -2 78`} fill="none" stroke={broker.hairColor} strokeWidth="12" strokeLinecap="round" />
          <path d={`M${right + 6} ${top + 20} q10 40 2 78`} fill="none" stroke={broker.hairColor} strokeWidth="12" strokeLinecap="round" />
          <path d={`M${left + 8} ${top + 14} Q${cx} ${top - 16} ${right - 8} ${top + 14}`} fill={broker.hairColor} />
        </>
      ) : (
        <path
          d={broker.hair === 0
            ? `M${left + 8} ${top + 22} Q${cx - 10} ${top - 8} ${right + 6} ${top + 8} L${right - 2} ${top + 26} Q${cx} ${top + 6} ${left + 14} ${top + 24} Z`
            : broker.hair === 3
              ? `M${left + 6} ${top + 20} Q${cx} ${top - 18} ${right - 6} ${top + 20} L${right - 10} ${eyeY - 8} Q${cx} ${top + 8} ${left + 10} ${eyeY - 8} Z`
              : `M${left + 4} ${top + 16} Q${cx} ${top - 14} ${right - 4} ${top + 16} L${right - 10} ${eyeY - 12} Q${cx} ${eyeY - 6} ${left + 10} ${eyeY - 12} Z`}
          fill={broker.hairColor}
        />
      )}
      {broker.hair === 3 ? <circle cx={cx + 16} cy={top - 4} r="11" fill={broker.hairColor} /> : null}
      {broker.beard === "mustache" ? <path d={`M${cx - 10} ${cy + 12} q5 4 10 0 q5 4 10 0 q-5 3 -10 1 q-5 2 -10 -1`} fill={broker.hairColor} /> : null}
      {broker.beard === "beard" ? <path d={`M${left + 10} ${cy + 6} Q${cx} ${cy + head.ry + 6} ${right - 10} ${cy + 6} Q${cx} ${cy + 10} ${left + 10} ${cy + 6}`} fill={broker.hairColor} /> : null}
      {broker.beard === "goatee" ? <path d={`M${cx - 6} ${cy + 14} q6 16 12 0 q-2 6 -6 6 q-4 0 -6 -6`} fill={broker.hairColor} /> : null}
      <path d={`M${cx - 20} ${eyeY - 9} q6 -5 12 -1 M${cx + 8} ${eyeY - 9} q6 -4 12 1`} fill="none" stroke={ink} strokeWidth="1.6" strokeLinecap="round" />
      <g className="broker-eyes">
        <ellipse cx={cx - 13} cy={eyeY} rx={broker.eyes === 1 ? 5 : 6.2} ry={broker.eyes === 1 ? 2.4 : 3.3} fill={ink} />
        <ellipse cx={cx + 13} cy={eyeY} rx={broker.eyes === 1 ? 5 : 6.2} ry={broker.eyes === 1 ? 2.4 : 3.3} fill={ink} />
        <circle cx={cx - 11.5} cy={eyeY - 0.6} r="0.9" fill="#f7f4ef" />
        <circle cx={cx + 14.5} cy={eyeY - 0.6} r="0.9" fill="#f7f4ef" />
        <rect className="broker-lid" x={cx - 20} y={eyeY - 4} width="14" height="8" rx="3" fill={broker.skin} />
        <rect className="broker-lid" x={cx + 6} y={eyeY - 4} width="14" height="8" rx="3" fill={broker.skin} />
      </g>
      {mouth(broker.expression, cx, cy + 16)}
      {broker.accessory === "headset" ? (
        <g fill="none" stroke="#101418" strokeWidth="1.75">
          <path d={`M${left + 8} ${eyeY + 4} v-16 q0 -24 ${head.rx - 8} -24 t${head.rx - 8} 24 v16`} />
          <rect x={left} y={eyeY - 6} width="9" height="14" rx="2.5" fill="#101418" />
          <rect x={right - 9} y={eyeY - 6} width="9" height="14" rx="2.5" fill="#101418" />
          {retired ? null : <circle className="duty-led" cx={right - 4.5} cy={eyeY - 1} r="1.7" fill="#2ee6c7" stroke="none" />}
        </g>
      ) : null}
      {broker.accessory === "visor" ? (
        <g>
          <path d={`M${left + 6} ${eyeY - 11} h${right - left - 12}`} stroke={tier} strokeWidth="1.6" strokeLinecap="round" />
          <rect x={left + 8} y={eyeY - 5} width={right - left - 16} height="9" rx="3" fill={tier} opacity="0.16" />
        </g>
      ) : null}
      {broker.accessory === "shades" ? (
        <g>
          <rect x={cx - 26} y={eyeY - 6} width="20" height="11" rx="2.5" fill="#12161c" />
          <rect x={cx + 6} y={eyeY - 6} width="20" height="11" rx="2.5" fill="#12161c" />
          <path d={`M${cx - 6} ${eyeY - 1} h12`} stroke="#12161c" strokeWidth="1.6" />
        </g>
      ) : null}
      {broker.accessory === "monocle" ? (
        <g fill="none" stroke={tier} strokeWidth="1.6">
          <circle cx={cx + 13} cy={eyeY} r="8" />
        </g>
      ) : null}
      {broker.glasses ? (
        <g fill="none" stroke="#243044" strokeWidth="1.4">
          <circle cx={cx - 13} cy={eyeY} r="8" />
          <circle cx={cx + 13} cy={eyeY} r="8" />
          <path d={`M${cx - 5} ${eyeY} h10`} />
        </g>
      ) : null}
      {broker.earpiece ? <circle cx={right - 2} cy={cy + 4} r="2.2" fill={tier} /> : null}
      {retired ? (
        <g>
          <rect x="48" y="176" width="104" height="20" rx="3" fill="#120e12" fillOpacity="0.9" stroke="#ff5d73" strokeWidth="1.4" />
          <text x="100" y="190" textAnchor="middle" fill="#ff5d73" fontSize="10" fontFamily="ui-monospace, monospace" letterSpacing="1.5">RETIRED</text>
        </g>
      ) : null}
    </svg>
      }
    />
  );
}
