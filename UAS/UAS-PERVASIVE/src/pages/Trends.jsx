import { useState } from "react";
import AppLayout from "../components/AppLayout.jsx";
import TrendChart from "../components/TrendChart.jsx";
import { useData } from "../context/DataContext.jsx";
import "./Trends.css";

const RANGES = [
  { key: "15m", label: "15 Min" },
  { key: "1h", label: "1 Hour" },
  { key: "24h", label: "24 Hours" },
  { key: "7d", label: "7 Days" },
];

const SERIES_META = {
  temperature: { label: "Temperature (°C)", color: "#4318ff" },
  vibration_rms: { label: "Vibration RMS (mm/s)", color: "#0f766e" },
  discharge_pressure: { label: "Discharge Pressure (bar)", color: "#7c3aed" },
  motor_current: { label: "Motor Current (A)", color: "#0ea5e9" },
};

// Threshold lines from the DESC threshold matrix (section 1.3), per series.
// Yellow = warning, red = critical.
const THRESHOLDS = {
  temperature: [
    { value: 55, color: "#f59e0b", label: "Warning" },
    { value: 70, color: "#ef4444", label: "Critical" },
  ],
  vibration_rms: [
    { value: 2.8, color: "#f59e0b", label: "Warning" },
    { value: 4.5, color: "#ef4444", label: "Critical" },
  ],
  discharge_pressure: [
    { value: 1.0, color: "#f59e0b", label: "Warning" },
    { value: 0.3, color: "#ef4444", label: "Critical" },
  ],
  motor_current: [
    { value: 3.5, color: "#f59e0b", label: "Warning" },
    { value: 4.5, color: "#ef4444", label: "Critical" },
  ],
};

export default function Trends() {
  const { equipment } = useData();
  const pumps = equipment.filter((item) => item.detail?.schema === "pump");
  const [machineId, setMachineId] = useState(pumps[0]?.id ?? "");
  const [range, setRange] = useState("24h");
  const [visible, setVisible] = useState(() => Object.fromEntries(Object.keys(SERIES_META).map((k) => [k, true])));
  const [parameter, setParameter] = useState("temperature");

  const machine = equipment.find((item) => item.id === machineId);
  const history = machine?.detail?.history?.[range];

  function toggle(key) {
    setVisible((v) => ({ ...v, [key]: !v[key] }));
  }

  return (
    <AppLayout>
      <header className="page-header">
        <div>
          <h1>Historical Trends</h1>
          <p>Compare telemetry against warning and critical thresholds.</p>
        </div>
      </header>

      {pumps.length === 0 ? (
        <p className="trends-empty">No equipment with historical telemetry is configured.</p>
      ) : (
        <section className="trends-card">
          <div className="trends-controls">
            <label>
              Machine
              <select value={machineId} onChange={(e) => setMachineId(e.target.value)}>
                {pumps.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.id} — {item.name}
                  </option>
                ))}
              </select>
            </label>

            <div className="range-group" role="group" aria-label="Time range">
              {RANGES.map((r) => (
                <button
                  key={r.key}
                  type="button"
                  className={`range-pill ${range === r.key ? "is-active" : ""}`}
                  onClick={() => setRange(r.key)}
                  aria-pressed={range === r.key}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          <div className="series-toggles" role="group" aria-label="Visible parameters">
            {Object.entries(SERIES_META).map(([key, meta]) => (
              <button
                key={key}
                type="button"
                className={`series-toggle ${visible[key] ? "is-on" : ""}`}
                onClick={() => toggle(key)}
                aria-pressed={visible[key]}
              >
                <span className="series-swatch" style={{ background: meta.color }} />
                {meta.label}
              </button>
            ))}
          </div>

          {history ? (
            <>
              <div className="parameter-tabs" role="tablist" aria-label="Chart parameter">
                {Object.keys(SERIES_META).map((key) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={parameter === key}
                    className={`parameter-tab ${parameter === key ? "is-active" : ""}`}
                    onClick={() => setParameter(key)}
                  >
                    {SERIES_META[key].label}
                  </button>
                ))}
              </div>

              <TrendChart
                labels={history.labels}
                series={
                  visible[parameter] && history.series[parameter]
                    ? [{ key: parameter, label: SERIES_META[parameter].label, color: SERIES_META[parameter].color, values: history.series[parameter] }]
                    : []
                }
                thresholds={THRESHOLDS[parameter]}
              />
              <p className="trends-note">
                Lines show {SERIES_META[parameter].label}. Yellow dashed = warning threshold, red dashed = critical threshold.
              </p>
            </>
          ) : (
            <p className="trends-empty">No history available for this machine and range.</p>
          )}
        </section>
      )}
    </AppLayout>
  );
}
