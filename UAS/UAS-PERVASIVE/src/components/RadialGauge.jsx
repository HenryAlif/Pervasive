const SIZE = 120;
const STROKE = 12;
const RADIUS = (SIZE - STROKE) / 2;
const CIRC = 2 * Math.PI * RADIUS;
// Gauge sweeps 270° (starts at 135°, ends at 405°), leaving a gap at the bottom.
const SWEEP_FRACTION = 0.75;
const ARC_LEN = CIRC * SWEEP_FRACTION;

const LEVEL_COLOR = {
  normal: "#22c55e",
  warning: "#f59e0b",
  critical: "#ef4444",
};

/**
 * Radial gauge with coloured threshold segments.
 * zones: [{ from, to, level: "normal" | "warning" | "critical" }]
 */
export default function RadialGauge({ value, unit, zones }) {
  const numeric = Number(value);
  const min = Math.min(...zones.map((z) => z.from));
  const max = Math.max(...zones.map((z) => z.to));
  const span = max - min || 1;
  const toFrac = (v) => Math.min(Math.max((v - min) / span, 0), 1);

  const cx = SIZE / 2;
  const cy = SIZE / 2;

  const markerFrac = toFrac(numeric);
  const angleRad = (135 + markerFrac * 270) * (Math.PI / 180);
  const mx = cx + Math.cos(angleRad) * RADIUS;
  const my = cy + Math.sin(angleRad) * RADIUS;

  const activeLevel = zones.find((z) => numeric >= z.from && numeric < z.to)?.level ?? "normal";

  return (
    <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="radial-gauge" role="img" aria-label={`${value} ${unit}, ${activeLevel}`}>
      <g transform={`rotate(135 ${cx} ${cy})`}>
        <circle
          cx={cx}
          cy={cy}
          r={RADIUS}
          fill="none"
          stroke="#eef1f8"
          strokeWidth={STROKE}
          strokeDasharray={`${ARC_LEN} ${CIRC}`}
        />
        {zones.map((z) => {
          const segFrom = toFrac(z.from);
          const segTo = toFrac(z.to);
          return (
            <circle
              key={`${z.from}-${z.to}`}
              cx={cx}
              cy={cy}
              r={RADIUS}
              fill="none"
              stroke={LEVEL_COLOR[z.level]}
              strokeWidth={STROKE}
              strokeDasharray={`${(segTo - segFrom) * ARC_LEN} ${CIRC}`}
              strokeDashoffset={-segFrom * ARC_LEN}
            />
          );
        })}
      </g>
      <circle cx={mx} cy={my} r="6" fill="#091b2b" stroke="#fff" strokeWidth="2" />
      <text x={cx} y={cy - 2} textAnchor="middle" className="radial-gauge-value">
        {value}
      </text>
      <text x={cx} y={cy + 16} textAnchor="middle" className="radial-gauge-unit">
        {unit}
      </text>
    </svg>
  );
}
