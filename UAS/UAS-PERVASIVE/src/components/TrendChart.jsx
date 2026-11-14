const WIDTH = 600;
const HEIGHT = 180;
const PAD = 12;

export default function TrendChart({ points, threshold, unit }) {
  const max = Math.max(...points, threshold) * 1.1;
  const min = Math.min(Math.min(...points), threshold) * 0.9;
  const range = max - min || 1;

  const toX = (i) => PAD + (i / (points.length - 1)) * (WIDTH - PAD * 2);
  const toY = (v) => HEIGHT - PAD - ((v - min) / range) * (HEIGHT - PAD * 2);

  const linePath = points.map((p, i) => `${i === 0 ? "M" : "L"}${toX(i)},${toY(p)}`).join(" ");
  const thresholdY = toY(threshold);

  const labels = ["00:00", "06:00", "12:00", "18:00", "Now"];

  return (
    <div className="trend-chart">
      <div className="trend-chart-legend">
        <span className="legend-item">
          <span className="legend-swatch swatch-line" /> Temperature
        </span>
        <span className="legend-item">
          <span className="legend-swatch swatch-dashed" /> Threshold ({threshold}
          {unit})
        </span>
      </div>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="trend-chart-svg" preserveAspectRatio="none">
        <line
          x1={PAD}
          y1={thresholdY}
          x2={WIDTH - PAD}
          y2={thresholdY}
          stroke="#ef4444"
          strokeWidth="2"
          strokeDasharray="6 6"
        />
        <path d={linePath} fill="none" stroke="#4318ff" strokeWidth="2.5" />
      </svg>
      <div className="trend-chart-labels">
        {labels.map((label) => (
          <span key={label}>{label}</span>
        ))}
      </div>
    </div>
  );
}
