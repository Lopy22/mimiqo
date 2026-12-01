import { brokerOf } from "@/lib/broker";

type Head = { rx: number; ry: number };

const HEADS: Head[] = [
  { rx: 36, ry: 44 },
  { rx: 40, ry: 38 },
  { rx: 32, ry: 48 },
  { rx: 42, ry: 40 },
  { rx: 34, ry: 46 },
];

export function BrokerPortrait({
  address,
  tier,
  retired = false,
  size = 168,
}: {
  address: string;
  tier: string;
  retired?: boolean;
  size?: number;
}) {
  const broker = brokerOf(address);
  const head = HEADS[broker.face];
  const cx = 100;
  const cy = 108;
  const top = cy - head.ry;
  const left = cx - head.rx;
  const right = cx + head.rx;
  const eyeY = cy - 8;
  const ink = "#1a140f";
  const suit = "#1b2430";
  const cloth = "#243244";
  return (
    <svg className={retired ? "broker retired" : "broker"} width={size} height={size * 1.16} viewBox="0 0 200 232" role="img" aria-label={`${broker.callSign}, ${broker.archetype}`}>
      <circle cx="100" cy="104" r="84" fill={tier} fillOpacity="0.16" />
      <circle cx="100" cy="104" r="84" fill="none" stroke={tier} strokeWidth="2.5" />
      <path d="M24 232c0-52 32-72 76-72s76 20 76 72" fill={suit} />
      <rect x={cx - 13} y={cy + head.ry - 18} width="26" height="30" rx="8" fill={broker.skin} />
      {broker.hair === 4 ? (
        <path d={`M${left - 12} ${cy + 4} Q${cx} ${top - 40} ${right + 12} ${cy + 4} L${right - 4} ${top + 24} Q${cx} ${top - 6} ${left + 4} ${top + 24} Z`} fill={broker.hairColor} />
      ) : null}
      <ellipse cx={cx} cy={cy} rx={head.rx} ry={head.ry} fill={broker.skin} />
      <path
        d={`M${left + 4} ${top + 18} Q${cx} ${top - (broker.hair === 3 ? 26 : 12)} ${right - 4} ${top + 18} L${right - 8} ${eyeY - 10} Q${cx} ${eyeY - 4} ${left + 8} ${eyeY - 10} Z`}
        fill={broker.hairColor}
      />
      {broker.hair === 3 ? <circle cx={cx + 18} cy={top - 2} r="12" fill={broker.hairColor} /> : null}
      {broker.hair === 2 ? (
        <>
          <path d={`M${left - 2} ${top + 28} q-6 36 8 58`} fill="none" stroke={broker.hairColor} strokeWidth="10" strokeLinecap="round" />
          <path d={`M${right + 2} ${top + 28} q6 36 -8 58`} fill="none" stroke={broker.hairColor} strokeWidth="10" strokeLinecap="round" />
        </>
      ) : null}
      {broker.hair === 5 ? <path d={`M${cx - 6} ${top + 6} l18 -16 8 22`} fill={broker.hairColor} /> : null}
      <g className="broker-eyes" style={{ transformOrigin: `${cx}px ${eyeY}px` }}>
        {broker.eyes === 3 ? (
          <path d={`M${cx - 22} ${eyeY} h16 M${cx + 6} ${eyeY} h16`} stroke={ink} strokeWidth="1.75" strokeLinecap="round" />
        ) : (
          <>
            <ellipse cx={cx - 14} cy={eyeY} rx={broker.eyes === 1 ? 5 : 6.5} ry={broker.eyes === 1 ? 2.2 : 3.4} fill={ink} />
            <ellipse cx={cx + 14} cy={eyeY} rx={broker.eyes === 1 ? 5 : 6.5} ry={broker.eyes === 1 ? 2.2 : 3.4} fill={ink} />
            <rect className="broker-lid" x={cx - 22} y={eyeY - 4} width="16" height="8" rx="3" fill={broker.skin} />
            <rect className="broker-lid" x={cx + 6} y={eyeY - 4} width="16" height="8" rx="3" fill={broker.skin} />
          </>
        )}
      </g>
      <path d={`M${cx - 18} ${eyeY - 10} h12 M${cx + 6} ${eyeY - 10} h12`} stroke={ink} strokeWidth="1.5" strokeLinecap="round" />
      <path d={`M${cx - 6} ${cy + 18} h12`} stroke={ink} strokeWidth="1.5" strokeLinecap="round" opacity="0.7" />
      {broker.collar === 0 ? <path d={`M${cx - 28} 176 l28 22 28 -22 v28 h-56z`} fill={cloth} /> : null}
      {broker.collar === 1 ? <rect x={cx - 26} y="168" width="52" height="22" rx="8" fill={cloth} /> : null}
      {broker.collar === 2 ? <path d={`M${cx - 24} 170 l24 28 24 -28`} fill="none" stroke={cloth} strokeWidth="8" strokeLinecap="round" /> : null}
      {broker.collar === 3 ? <path d={`M${cx - 22} 174 h44 v16 h-44z`} fill={cloth} /> : null}
      {broker.accessory === "headset" ? (
        <g fill="none" stroke={ink} strokeWidth="1.75">
          <path d={`M${left + 6} ${eyeY} v-20 q0 -28 ${head.rx - 6} -28 h0 q${head.rx - 6} 0 ${head.rx - 6} 28 v20`} />
          <rect x={left - 2} y={eyeY - 8} width="10" height="16" rx="3" fill="#101418" />
          <rect x={right - 8} y={eyeY - 8} width="10" height="16" rx="3" fill="#101418" />
          {retired ? null : <circle className="duty-led" cx={right - 3} cy={eyeY - 2} r="2" fill="#2ee6c7" stroke="none" />}
        </g>
      ) : null}
      {broker.accessory === "visor" ? (
        <g>
          <path d={`M${left + 8} ${eyeY - 14} h${head.rx * 2 - 16}`} stroke={tier} strokeWidth="1.75" strokeLinecap="round" />
          <rect x={left + 10} y={eyeY - 8} width={head.rx * 2 - 20} height="12" rx="4" fill={tier} opacity="0.18" />
        </g>
      ) : null}
      {broker.accessory === "shades" ? (
        <g>
          <rect x={cx - 28} y={eyeY - 7} width="22" height="12" rx="3" fill="#14181f" />
          <rect x={cx + 6} y={eyeY - 7} width="22" height="12" rx="3" fill="#14181f" />
          <path d={`M${cx - 6} ${eyeY - 1} h12`} stroke="#14181f" strokeWidth="1.75" />
        </g>
      ) : null}
      {broker.accessory === "monocle" ? (
        <g fill="none" stroke={tier} strokeWidth="1.75">
          <circle cx={cx + 14} cy={eyeY} r="9" />
          <path d={`M${cx + 21} ${eyeY + 6} q6 8 1 14`} />
        </g>
      ) : null}
      {broker.accessory === "tie" ? <path d={`M${cx - 5} 188 l5 22 5 -22 z`} fill={tier} /> : null}
      {retired ? (
        <g transform="rotate(-8 100 206)">
          <rect x="46" y="196" width="108" height="22" rx="4" fill="#100e12" fillOpacity="0.88" stroke="#ff5d73" strokeWidth="1.5" />
          <text x="100" y="211" textAnchor="middle" fill="#ff5d73" fontSize="11" fontFamily="ui-monospace, monospace" letterSpacing="2">RETIRED</text>
        </g>
      ) : null}
    </svg>
  );
}
