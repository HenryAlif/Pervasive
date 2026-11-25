import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import AppLayout from "../components/AppLayout.jsx";
import Dialog from "../components/Dialog.jsx";
import Sparkline from "../components/Sparkline.jsx";
import { formatClock, selectDashboardAlarms } from "../utils/alarms.js";
import { useData } from "../context/DataContext.jsx";
import "./Dashboard.css";

const asset = (name) => `/assets/${name}`;

const alarmIcons = {
  Critical: "d7b92.svg",
  Warning: "a2c4c.svg",
};

const CONNECTIVITY_LABEL = {
  ONLINE: "Online",
  OFFLINE: "Offline",
  STALE: "Stale Data",
};

function ConnectivityBadge({ state }) {
  return (
    <span className={`connectivity-badge conn-${state.toLowerCase()}`}>
      <span className="connectivity-dot" aria-hidden="true" />
      {CONNECTIVITY_LABEL[state] ?? state}
    </span>
  );
}

function EquipmentCard({ item, onOpen }) {
  return (
    <button
      className={`equipment-card status-${item.status.toLowerCase()}`}
      onClick={() => onOpen(item)}
      type="button"
      aria-label={`View ${item.name} details`}
    >
      {item.status === "Critical" && <span className="critical-corner" />}
      <ConnectivityBadge state={item.connectivity ?? "ONLINE"} />
      <Sparkline values={item.sparkline} status={item.status} />
      <span className="card-top">
        <span className="equipment-title">
          <span className="equipment-id">{item.id}</span>
          <strong>{item.name}</strong>
        </span>
        <span className={`status-pill pill-${item.status.toLowerCase()}`}>{item.status}</span>
      </span>
      <span className="metric">
        <span className={`metric-label ${item.alert ? "is-alert" : ""}`}>
          {item.alert && <img src={asset("3fd7f.svg")} alt="" />}
          {item.alert ?? item.metric}
        </span>
        <span>
          <b>{item.value}</b> <small>{item.unit}</small>
        </span>
      </span>
    </button>
  );
}

export default function Dashboard() {
  const navigate = useNavigate();
  const { equipment, alarms, loading } = useData();
  const [workOrderOpen, setWorkOrderOpen] = useState(false);

  // Today's unresolved alarms only, newest first (see utils/alarms.js).
  const { items: recentAlarms, hiddenCount } = selectDashboardAlarms(alarms, new Date());

  const total = equipment.length;
  const normal = equipment.filter((item) => item.status === "Normal").length;
  const warning = equipment.filter((item) => item.status === "Warning").length;
  const critical = equipment.filter((item) => item.status === "Critical").length;

  const connectivityStates = equipment.map((item) => item.connectivity ?? "ONLINE");
  const onlineCount = connectivityStates.filter((s) => s === "ONLINE").length;
  const overallConnectivity = onlineCount === total ? "ONLINE" : onlineCount === 0 ? "OFFLINE" : "STALE";

  return (
    <AppLayout onCreateWorkOrder={() => setWorkOrderOpen(true)}>
      <header className="page-header dashboard-header">
        <div>
          <h1>Site Overview</h1>
          <p>
            Connectivity: <ConnectivityBadge state={overallConnectivity} /> • {onlineCount} of {total} online
          </p>
        </div>
        <div className="kpi-bar" aria-label="Status summary">
          {[
            ["TOTAL", total, "total"],
            ["NORMAL", normal, "normal"],
            ["WARNING", warning, "warning"],
            ["CRITICAL", critical, "danger"],
          ].map(([label, value, tone]) => (
            <div className={`kpi kpi-${tone}`} key={label}>
              <span>{label}</span>
              <strong>{value}</strong>
            </div>
          ))}
        </div>
      </header>

      {loading ? (
        <p className="loading-note">Loading equipment data...</p>
      ) : (
        <div className="dashboard-layout">
          <section className="equipment-grid" aria-label="Equipment status">
            {equipment.map((item) => (
              <EquipmentCard item={item} key={item.id} onOpen={(it) => navigate(`/equipment/${it.id}`)} />
            ))}
          </section>

          <aside className="alarms-panel">
            <header>
              <h2>Recent Alarms</h2>
              <Link to="/alarms">View All</Link>
            </header>
            <div className="alarm-list">
              {recentAlarms.length === 0 && (
                <div className="all-clear">No unresolved alarms reported today.</div>
              )}
              {recentAlarms.map((alarm) => (
                <article className="alarm-item" key={alarm.id}>
                  <img src={asset(alarmIcons[alarm.severity])} alt="" />
                  <div>
                    <p>
                      <strong>
                        {alarm.machineId} {alarm.parameter} {alarm.severity === "Critical" ? "Alert" : "Warning"}
                      </strong>
                      <time>{formatClock(alarm.timestamp)}</time>
                    </p>
                    <span>
                      {alarm.machineName} — {alarm.parameter} reading {alarm.value}.
                    </span>
                  </div>
                </article>
              ))}
              {hiddenCount > 0 && (
                <Link className="alarm-more" to="/alarms">
                  +{hiddenCount} more unresolved
                </Link>
              )}
            </div>
          </aside>
        </div>
      )}

      {workOrderOpen && (
        <Dialog title="Create Work Order" onClose={() => setWorkOrderOpen(false)}>
          <form
            className="modal-form"
            onSubmit={(event) => {
              event.preventDefault();
              setWorkOrderOpen(false);
            }}
          >
            <label>
              Equipment
              <select defaultValue={equipment[0]?.id}>
                {equipment.map((item) => (
                  <option value={item.id} key={item.id}>
                    {item.id} — {item.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Work description
              <textarea placeholder="Describe the inspection details..." required />
            </label>
            <button type="submit">Create Work Order</button>
          </form>
        </Dialog>
      )}
    </AppLayout>
  );
}
