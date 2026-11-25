const WIDTH = 600;
const HEIGHT = 180;
const PAD = 12;

/**
 * Multi-series line chart.
 * series: [{ key, label, color, values: number[] }]
 * thresholds: [{ value, color, label, dashed }]
 * labels: x-axis labels (same length as each series)
 */
export default function TrendChart({ labels, series, thresholds = [], unit = "" }) {
  const allValues = [...series.flatMap((s) => s.values), ...thresholds.map((t) => t.value)];
  const rawMax = Math.max(...allValues);
  const rawMin = Math.min(...allValues);
  const span = rawMax - rawMin || 1;
  const max = rawMax + span * 0.1;
  const min = rawMin - span * 0.1;
  const range = max - min;

  const count = labels.length;
  const toX = (i) => PAD + (i / Math.max(count - 1, 1)) * (WIDTH - PAD * 2);
  const toY = (v) => HEIGHT - PAD - ((v - min) / range) * (HEIGHT - PAD * 2);

  const pathFor = (values) =>
    values.map((v, i) => `${i === 0 ? "M" : "L"}${toX(i).toFixed(1)},${toY(v).toFixed(1)}`).join(" ");

  return (
    <div className="trend-chart">
      <div className="trend-chart-legend">
        {series.map((s) => (
          <span className="legend-item" key={s.key}>
            <span className="legend-swatch" style={{ borderTopColor: s.color }} /> {s.label}
          </span>
        ))}
        {thresholds.map((t) => (
          <span className="legend-item" key={t.label}>
            <span
              className="legend-swatch swatch-dashed"
              style={{ borderTopColor: t.color }}
            />
            {t.label} ({t.value}
            {unit})
          </span>
        ))}
      </div>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="trend-chart-svg" preserveAspectRatio="none">
        {thresholds.map((t) => (
          <line
            key={t.label}
            x1={PAD}
            y1={toY(t.value)}
            x2={WIDTH - PAD}
            y2={toY(t.value)}
            stroke={t.color}
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
            strokeDasharray="6 6"
          />
        ))}
        {series.map((s) => (
          <path key={s.key} d={pathFor(s.values)} fill="none" stroke={s.color} strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
        ))}
      </svg>
      <div className="trend-chart-labels">
        {labels.map((label, i) => (
          <span key={`${label}-${i}`}>{label}</span>
        ))}
      </div>
    </div>
  );
}
