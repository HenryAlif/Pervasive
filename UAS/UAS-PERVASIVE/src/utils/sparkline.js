// Pure helpers that turn a list of numbers into an SVG path for the dashboard
// sparkline. Geometry matches the original hand-drawn assets: a 316.66 x 96
// viewBox, a stroke of 6.37, and a smooth curve.

export const VIEW_WIDTH = 316.66;
export const VIEW_HEIGHT = 96;
const STROKE = 6.37;
const MAX_POINTS = 12;
// Y-range floor, as a fraction of the mean, so tiny fluctuations stay calm.
const MIN_RANGE_RATIO = 0.1;

/** Reduce a long series to at most MAX_POINTS by averaging buckets. */
export function downsample(values, target = MAX_POINTS) {
  const clean = values.filter((v) => Number.isFinite(v));
  if (clean.length <= target) return clean;
  const out = [];
  const size = clean.length / target;
  for (let i = 0; i < target; i++) {
    const start = Math.floor(i * size);
    const end = Math.max(Math.floor((i + 1) * size), start + 1);
    const bucket = clean.slice(start, end);
    out.push(bucket.reduce((sum, v) => sum + v, 0) / bucket.length);
  }
  return out;
}

/** Returns { flat: true } when there is nothing meaningful to draw as a curve. */
export function toPoints(values) {
  const clean = downsample(values ?? []);
  if (clean.length < 2) return { flat: true, points: [] };

  const min = Math.min(...clean);
  const max = Math.max(...clean);
  const mean = clean.reduce((s, v) => s + v, 0) / clean.length;
  const span = Math.max(max - min, Math.abs(mean) * MIN_RANGE_RATIO, 1e-9);

  if (max - min < 1e-9) return { flat: true, points: [] };

  const pad = STROKE / 2;
  const usable = VIEW_HEIGHT - STROKE;
  const lo = min - (span - (max - min)) / 2;

  const points = clean.map((v, i) => ({
    x: (i / (clean.length - 1)) * VIEW_WIDTH,
    y: pad + usable - ((v - lo) / span) * usable,
  }));
  return { flat: false, points };
}

/** Smooth path through points using a Catmull-Rom to cubic Bezier conversion. */
export function buildSmoothPath(points) {
  if (points.length === 0) return "";
  if (points.length === 1) return `M${points[0].x},${points[0].y}`;

  let d = `M${points[0].x.toFixed(2)},${points[0].y.toFixed(2)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C${c1x.toFixed(2)},${c1y.toFixed(2)} ${c2x.toFixed(2)},${c2y.toFixed(2)} ${p2.x.toFixed(2)},${p2.y.toFixed(2)}`;
  }
  return d;
}

/** Flat dashed line used when there is no data or no variation. */
export const FLAT_PATH = `M0 ${VIEW_HEIGHT * 0.6}H${VIEW_WIDTH}`;
