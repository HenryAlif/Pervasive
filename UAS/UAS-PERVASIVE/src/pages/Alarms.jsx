import { useState } from "react";
import { Link } from "react-router-dom";
import AppLayout from "../components/AppLayout.jsx";
import Dialog from "../components/Dialog.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useData } from "../context/DataContext.jsx";
import "./Alarms.css";

function toLocalInput(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const offsetMs = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

function formatTimestamp(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

const filters = ["All", "Critical", "Warning"];
const SEVERITY_OPTIONS = ["Warning", "Critical"];

function defaultTimestamp() {
  return new Date().toISOString();
}

export default function Alarms() {
  const { alarms, equipment, createAlarm, updateAlarm, deleteAlarm } = useData();
  const { user, can } = useAuth();
  const [activeFilter, setActiveFilter] = useState("All");
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(null);

  // Acknowledgment is one-way: once acknowledged, the operator name and time are
  // stored and the action cannot be reverted.
  const acknowledge = (alarm) => {
    if (alarm.acknowledged) return;
    const now = new Date();
    updateAlarm(alarm.id, {
      acknowledged: true,
      ackBy: user?.name ?? "Unknown user",
      ackTimestamp: now.toISOString(),
    });
  };

  function openCreate() {
    const firstMachine = equipment[0];
    setForm({
      machineId: firstMachine?.id ?? "",
      parameter: "",
      value: "",
      severity: SEVERITY_OPTIONS[0],
      timestamp: defaultTimestamp(),
    });
    setFormOpen(true);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const machine = equipment.find((item) => item.id === form.machineId);
    await createAlarm({
      timestamp: form.timestamp,
      machineId: form.machineId,
      machineName: machine?.name ?? form.machineId,
      parameter: form.parameter,
      value: form.value,
      severity: form.severity,
      acknowledged: false,
    });
    setFormOpen(false);
  }

  async function handleDelete(alarm) {
    if (!window.confirm(`Delete alarm ${alarm.id} — ${alarm.machineName} / ${alarm.parameter}?`)) return;
    await deleteAlarm(alarm.id);
  }

  const visible = alarms.filter((alarm) => activeFilter === "All" || alarm.severity === activeFilter);

  return (
    <AppLayout>
      <header className="page-header alarms-page-header">
        <div>
          <h1>Global Alarm List</h1>
          <p>Monitor and manage all system alerts.</p>
        </div>
        <div className="filter-bar" role="group" aria-label="Filter alarms by severity">
          {filters.map((filter) => (
            <button
              key={filter}
              type="button"
              className={`filter-pill ${activeFilter === filter ? "is-active" : ""}`}
              onClick={() => setActiveFilter(filter)}
            >
              {filter !== "All" && <span className={`filter-dot dot-${filter.toLowerCase()}`} />}
              {filter}
            </button>
          ))}
        </div>
        {can("manage_alarms") && (
        <button className="add-alarm-button" type="button" onClick={openCreate}>
          + New Alarm
        </button>
        )}
      </header>

      <section className="alarms-table-card">
        <table className="alarms-table">
          <thead>
            <tr>
              <th>Timestamp</th>
              <th>Alarm ID</th>
              <th>Machine</th>
              <th>Parameter</th>
              <th>Value</th>
              <th>Rule</th>
              <th>Threshold</th>
              <th>Severity</th>
              <th>Acknowledgment</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((alarm) => (
              <tr key={alarm.id} className={alarm.acknowledged ? "is-acknowledged" : ""}>
                <td>{formatTimestamp(alarm.timestamp)}</td>
                <td>{alarm.id}</td>
                <td>
                  <Link className="machine-link" to={`/equipment/${alarm.machineId}`}>
                    {alarm.machineId}
                  </Link>
                  <span className="machine-name-sub">{alarm.machineName}</span>
                </td>
                <td>{alarm.parameter}</td>
                <td>{alarm.value}</td>
                <td>{alarm.rule ?? "—"}</td>
                <td>{alarm.threshold ?? "—"}</td>
                <td>
                  <span className={`status-pill pill-${alarm.severity.toLowerCase()}`}>{alarm.severity}</span>
                </td>
                <td>
                  {alarm.acknowledged ? (
                    <span className="ack-record">
                      <strong>{alarm.ackBy ?? "—"}</strong>
                      <small>{formatTimestamp(alarm.ackTimestamp)}</small>
                    </span>
                  ) : (
                    <span className="ack-pending">Pending</span>
                  )}
                </td>
                <td>
                  <div className="alarm-action-cell">
                    {can("acknowledge_alarm") && <button
                      type="button"
                      className={`ack-button ${alarm.acknowledged ? "is-done" : ""}`}
                      onClick={() => acknowledge(alarm)}
                      disabled={alarm.acknowledged}
                      aria-label={alarm.acknowledged ? "Acknowledged" : "Acknowledge alarm"}
                    >
                      ✓
                    </button>}
                    {can("manage_alarms") && <button
                      type="button"
                      className="ack-button danger"
                      onClick={() => handleDelete(alarm)}
                      aria-label={`Delete alarm ${alarm.id}`}
                    >
                      🗑
                    </button>}
                  </div>
                </td>
              </tr>
            ))}
            {visible.length === 0 && (
              <tr>
                <td colSpan={7} className="empty-row">
                  No alarms match this filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>

      {formOpen && form && (
        <Dialog title="New Alarm" onClose={() => setFormOpen(false)}>
          <form className="modal-form" onSubmit={handleSubmit}>
            <label>
              Machine
              <select
                required
                value={form.machineId}
                onChange={(event) => setForm((f) => ({ ...f, machineId: event.target.value }))}
              >
                {equipment.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.id} — {item.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Parameter
              <input
                required
                placeholder="e.g. Vibration"
                value={form.parameter}
                onChange={(event) => setForm((f) => ({ ...f, parameter: event.target.value }))}
              />
            </label>
            <label>
              Value
              <input
                required
                placeholder="e.g. 6.8 mm/s"
                value={form.value}
                onChange={(event) => setForm((f) => ({ ...f, value: event.target.value }))}
              />
            </label>
            <label>
              Severity
              <select
                value={form.severity}
                onChange={(event) => setForm((f) => ({ ...f, severity: event.target.value }))}
              >
                {SEVERITY_OPTIONS.map((severity) => (
                  <option key={severity} value={severity}>
                    {severity}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Timestamp
              <input
                required
                type="datetime-local"
                value={toLocalInput(form.timestamp)}
                onChange={(event) =>
                  setForm((f) => ({ ...f, timestamp: new Date(event.target.value).toISOString() }))
                }
              />
            </label>
            <button type="submit">Add Alarm</button>
          </form>
        </Dialog>
      )}
    </AppLayout>
  );
}
