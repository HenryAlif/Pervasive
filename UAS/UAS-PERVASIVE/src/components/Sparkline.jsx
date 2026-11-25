import { FLAT_PATH, VIEW_HEIGHT, VIEW_WIDTH, buildSmoothPath, toPoints } from "../utils/sparkline.js";

const STATUS_COLOR = {
  Normal: "#22C55E",
  Warning: "#F59E0B",
  Critical: "#EF4444",
};

/**
 * Dashboard card sparkline. Keeps the original visual (viewBox, stroke, round
 * caps, absolute bottom placement via the .sparkline class) but draws the path
 * from `values`, coloured by the card's status.
 */
export default function Sparkline({ values, status = "Normal", className = "sparkline" }) {
  const { flat, points } = toPoints(values);
  const d = flat ? FLAT_PATH : buildSmoothPath(points);
  const color = STATUS_COLOR[status] ?? STATUS_COLOR.Normal;

  return (
    <svg
      className={className}
      viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
      preserveAspectRatio="none"
      overflow="visible"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth="6.37"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={flat ? "12.4 6.2" : undefined}
      />
    </svg>
  );
}
