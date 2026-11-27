import { Link, useNavigate, useParams } from "react-router-dom";
import AppLayout from "../components/AppLayout.jsx";
import RadialGauge from "../components/RadialGauge.jsx";
import Sparkline from "../components/Sparkline.jsx";
import TrendChart from "../components/TrendChart.jsx";
import { useData } from "../context/DataContext.jsx";
import { selectMachineAlarms } from "../utils/alarms.js";
import "./EquipmentDetail.css";

const asset = (name) => `/assets/${name}`;

const alarmIcons = {
  Critical: "d7b92.svg",
  Warning: "a2c4c.svg",
};

const SOURCE_LABEL = {
  PHYSICAL_SENSOR: "Physical Sensor",
  SIMULATED: "Simulated",
};

// Components of a centrifugal pump, shown in the schematic. Each is linked to
// the metric whose reading it influences most directly.
const PUMP_PARTS = [
  { key: "motor", label: "Motor", metric: "motor_current" },
  { key: "bearing", label: "Bearing House", metric: "temperature" },
  { key: "seal", label: "Mechanical Seal", metric: "discharge_pressure" },
  { key: "impeller", label: "Impeller", metric: "vibration_rms" },
];

function PumpSchematic({ metricsByKey }) {
  return (
    <section className="pump-schematic" aria-label="Pump component schematic">
      <h2>Pump Components</h2>
      <div className="pump-schematic-grid">
        {PUMP_PARTS.map((part) => {
          const metric = metricsByKey[part.metric];
          const level = metric?.level ?? "normal";
          return (
            <div className={`pump-part part-${level}`} key={part.key}>
              <span className="pump-part-name">{part.label}</span>
              <span className="pump-part-value">
                {metric ? `${metric.value} ${metric.unit}` : "—"}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function formatTimestamp(value) {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) return value ?? "—";
  return date.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

/** X-axis labels for a 24h series: evenly spaced from 24h ago to now. */
function trendLabels(count) {
  if (count < 2) return ["Now"];
  // 12 points cover 24h in 2-hour steps; any other count is spread evenly.
  const stepHours = count === 12 ? 2 : 24 / (count - 1);
  return Array.from({ length: count }, (_, i) => {
    if (i === count - 1) return "Now";
    return `-${Math.round(24 - i * stepHours)}h`;
  });
}

function levelFor(value, zones) {
  const numeric = Number(value);
  return zones.find((z) => numeric >= z.from && numeric < z.to)?.level ?? "normal";
}

export default function EquipmentDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { equipment, alarms } = useData();
  const item = equipment.find((eq) => eq.id === id);

  if (!item) {
    return (
      <AppLayout>
        <div className="equipment-not-found">
          <p>Equipment "{id}" was not found.</p>
          <button type="button" onClick={() => navigate("/dashboard")}>
            Back to Dashboard
          </button>
        </div>
      </AppLayout>
    );
  }

  const machineAlarms = selectMachineAlarms(alarms, item.id, 3);
  const isPump = item.detail.schema === "pump";

  const metricsByKey = isPump
    ? Object.fromEntries(
        item.detail.metrics.map((m) => [m.key, { ...m, level: levelFor(m.value, m.zones) }]),
      )
    : {};

  return (
    <AppLayout>
      <header className="detail-header">
        <button
          className="back-button"
          type="button"
          onClick={() => navigate("/dashboard")}
          aria-label="Back to Dashboard"
        >
          ←
        </button>
        <div className="detail-title">
          <h1>
            {item.id} {item.name}
          </h1>
          <p>{item.detail.zone}</p>
        </div>
        <div className="detail-badges">
        <span className={`status-pill pill-${item.status.toLowerCase()}`}>{item.status}</span>
        {isPump && item.ruleResults && (
          <div className="rule-chips" aria-label="Triggered rules">
            {item.ruleResults.filter((r) => r.rule).length === 0 ? (
              <span className="rule-chip rule-none">No rule triggered</span>
            ) : (
              item.ruleResults
                .filter((r) => r.rule)
                .map((r) => (
                  <span key={r.rule} className={`rule-chip rule-${String(r.level).toLowerCase()}`}>
                    {r.rule} · {r.level}
                  </span>
                ))
            )}
          </div>
        )}
        </div>
      </header>

      <div className="detail-layout">
        <div className="detail-main">
          {isPump ? (
            <section className="gauge-grid" aria-label="Live readings">
              {item.detail.metrics.map((metric) => (
                <article className="gauge-tile" key={metric.key}>
                  <div className="gauge-tile-head">
                    <span className="metric-tile-label">{metric.label}</span>
                    <span className={`source-badge source-${metric.source.toLowerCase()}`}>
                      {SOURCE_LABEL[metric.source] ?? metric.source}
                    </span>
                  </div>
                  <RadialGauge value={metric.value} unit={metric.unit} zones={metric.zones} />
                  <span className={`gauge-level level-${levelFor(metric.value, metric.zones)}`}>
                    {levelFor(metric.value, metric.zones)}
                  </span>
                </article>
              ))}
            </section>
          ) : (
            <section className="metric-grid" aria-label="Live readings">
              {item.detail.metrics.map((metric) => (
                <article className="metric-tile" key={metric.label}>
                  <Sparkline values={metric.sparkline} status={item.status} className="metric-sparkline" />
                  <span className="metric-tile-label">{metric.label}</span>
                  <span className="metric-tile-value">
                    <b>{metric.value}</b> <small>{metric.unit}</small>
                  </span>
                </article>
              ))}
            </section>
          )}

          {isPump && <PumpSchematic metricsByKey={metricsByKey} />}
        </div>

        <div className="detail-side">
          <aside className="alarms-panel detail-alarms">
            <header>
              <h2>Recent Alarm History</h2>
              <Link to="/alarms">View All</Link>
            </header>
            <div className="alarm-list">
              {machineAlarms.length === 0 && <div className="all-clear">No recent alarms for this machine.</div>}
              {machineAlarms.map((alarm) => (
                <article className="alarm-item" key={alarm.id}>
                  <img src={asset(alarmIcons[alarm.severity])} alt="" />
                  <div>
                    <p>
                      <strong>{alarm.parameter}</strong>
                      <time>{formatTimestamp(alarm.timestamp)}</time>
                    </p>
                    <span>
                      {alarm.value} —{" "}
                      <span className={`status-pill pill-${alarm.severity.toLowerCase()}`}>{alarm.severity}</span>
                    </span>
                  </div>
                </article>
              ))}
            </div>
          </aside>
        </div>

        {!isPump && (
          <section className="trend-card trend-card-wide">
            <header>
              <h2>Performance Trend (24h)</h2>
            </header>
            <TrendChart
              labels={trendLabels(item.detail.trend.points.length)}
              series={[
                {
                  key: "trend",
                  label: item.detail.trend.unit,
                  color: "#4318ff",
                  values: item.detail.trend.points,
                },
              ]}
              thresholds={[{ value: item.detail.trend.threshold, color: "#ef4444", label: "Threshold" }]}
              unit={item.detail.trend.unit}
            />
          </section>
        )}
      </div>
    </AppLayout>
  );
}
