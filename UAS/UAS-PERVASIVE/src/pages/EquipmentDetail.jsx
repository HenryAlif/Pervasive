import { Link, useNavigate, useParams } from "react-router-dom";
import AppLayout from "../components/AppLayout.jsx";
import TrendChart from "../components/TrendChart.jsx";
import { useData } from "../context/DataContext.jsx";
import "./EquipmentDetail.css";

const asset = (name) => `/assets/${name}`;

const alarmIcons = {
  Critical: "d7b92.svg",
  Warning: "a2c4c.svg",
};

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

  const machineAlarms = alarms.filter((alarm) => alarm.machineId === item.id).slice(0, 3);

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
        <span className={`status-pill pill-${item.status.toLowerCase()}`}>{item.status}</span>
      </header>

      <div className="detail-layout">
        <section className="metric-grid" aria-label="Live readings">
          {item.detail.metrics.map((metric) => (
            <article className="metric-tile" key={metric.label}>
              <img className="metric-sparkline" src={asset(metric.graph)} alt="" />
              <span className="metric-tile-label">{metric.label}</span>
              <span className="metric-tile-value">
                <b>{metric.value}</b> <small>{metric.unit}</small>
              </span>
            </article>
          ))}
        </section>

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
                      <time>{alarm.timestamp}</time>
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

          <section className="trend-card">
            <header>
              <h2>Performance Trend (24h)</h2>
            </header>
            <TrendChart
              points={item.detail.trend.points}
              threshold={item.detail.trend.threshold}
              unit={item.detail.trend.unit}
            />
          </section>
        </div>
      </div>
    </AppLayout>
  );
}
