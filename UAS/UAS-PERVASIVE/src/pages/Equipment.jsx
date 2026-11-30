import { useState } from "react";
import { useNavigate } from "react-router-dom";
import AppLayout from "../components/AppLayout.jsx";
import Dialog from "../components/Dialog.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useData } from "../context/DataContext.jsx";
import "./Equipment.css";

const STATUS_OPTIONS = ["Normal", "Warning", "Critical"];
const DEFAULT_GRAPH = "dea69.svg";

const emptyForm = {
  id: "",
  name: "",
  zone: "",
  status: "Normal",
  metric: "",
  value: "",
  unit: "",
  alert: "",
};

function toFormState(item) {
  return {
    id: item.id,
    name: item.name,
    zone: item.detail?.zone ?? "",
    status: item.status,
    statusDerived: Boolean(item.statusDerived),
    metric: item.metric,
    value: item.value,
    unit: item.unit,
    alert: item.alert ?? "",
  };
}

function buildRecord(form, existing) {
  const primaryMetric = { label: form.metric, value: form.value, unit: form.unit, graph: DEFAULT_GRAPH };
  const baseMetrics = existing?.detail?.metrics ?? [primaryMetric, primaryMetric, primaryMetric, primaryMetric];
  // Append the new reading to the sparkline history (capped at 30 points) so the
  // card's chart moves when a value is edited. A new machine starts empty.
  const numericValue = Number(form.value);
  const previous = existing?.sparkline ?? [];
  const sparkline = Number.isFinite(numericValue)
    ? [...previous, numericValue].slice(-30)
    : previous;

  return {
    name: form.name,
    status: form.status,
    metric: form.metric,
    value: form.value,
    unit: form.unit,
    graph: existing?.graph ?? DEFAULT_GRAPH,
    sparkline,
    alert: form.alert || undefined,
    detail: {
      zone: form.zone,
      metrics: existing ? baseMetrics : [primaryMetric, primaryMetric, primaryMetric, primaryMetric],
      trend: existing?.detail?.trend ?? {
        unit: form.unit,
        threshold: Number(form.value) || 0,
        points: new Array(12).fill(Number(form.value) || 0),
      },
    },
  };
}

export default function Equipment() {
  const navigate = useNavigate();
  const { can } = useAuth();
  const { equipment, loading, createEquipment, updateEquipment, deleteEquipment } = useData();
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);

  function openCreate() {
    setEditingId(null);
    setForm(emptyForm);
    setFormOpen(true);
  }

  function openEdit(item) {
    setEditingId(item.id);
    setForm(toFormState(item));
    setFormOpen(true);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const existing = editingId ? equipment.find((item) => item.id === editingId) : null;
    const record = buildRecord(form, existing);
    if (editingId) {
      await updateEquipment(editingId, record);
    } else {
      await createEquipment(record);
    }
    setFormOpen(false);
  }

  async function handleDelete(item) {
    if (!window.confirm(`Delete ${item.id} — ${item.name}? This cannot be undone.`)) return;
    await deleteEquipment(item.id);
  }

  return (
    <AppLayout>
      <header className="page-header">
        <div>
          <h1>Equipment Management</h1>
          <p>Manage every monitored device — add, rename, or retire equipment as the plant changes.</p>
        </div>
        {can("manage_equipment") && <button className="add-equipment-button" type="button" onClick={openCreate}>
          + Add Equipment
        </button>}
      </header>

      {loading ? (
        <p className="loading-note">Loading equipment data...</p>
      ) : (
        <section className="manage-grid" aria-label="Monitored equipment">
          {equipment.map((item) => (
            <article className="manage-card" key={item.id}>
              <button
                className="manage-card-body"
                type="button"
                onClick={() => navigate(`/equipment/${item.id}`)}
                aria-label={`View ${item.name} details`}
              >
                <span className="manage-card-top">
                  <span className="equipment-title">
                    <span className="equipment-id">{item.id}</span>
                    <strong>{item.name}</strong>
                  </span>
                  <span className={`status-pill pill-${item.status.toLowerCase()}`}>{item.status}</span>
                </span>
                <span className="manage-card-zone">{item.detail?.zone ?? "—"}</span>
                <span className="manage-card-metric">
                  {item.metric}: <b>{item.value}</b> <small>{item.unit}</small>
                </span>
              </button>
              {can("manage_equipment") && <div className="manage-card-actions">
                <button type="button" onClick={() => openEdit(item)} aria-label={`Edit ${item.name}`}>
                  ✎ Edit
                </button>
                <button
                  type="button"
                  className="danger"
                  onClick={() => handleDelete(item)}
                  aria-label={`Delete ${item.name}`}
                >
                  🗑 Delete
                </button>
              </div>}
            </article>
          ))}
        </section>
      )}

      {formOpen && (
        <Dialog title={editingId ? `Edit ${editingId}` : "Add Equipment"} onClose={() => setFormOpen(false)}>
          <form className="modal-form" onSubmit={handleSubmit}>
            <label>
              Name
              <input
                required
                value={form.name}
                onChange={(event) => setForm((f) => ({ ...f, name: event.target.value }))}
              />
            </label>
            <label>
              Zone
              <input
                placeholder="e.g. Zone A — Centrifugal Module"
                value={form.zone}
                onChange={(event) => setForm((f) => ({ ...f, zone: event.target.value }))}
              />
            </label>
            <label>
              Status
              <select
                value={form.status}
                disabled={form.statusDerived}
                onChange={(event) => setForm((f) => ({ ...f, status: event.target.value }))}
              >
                {STATUS_OPTIONS.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
              {form.statusDerived && <small className="status-note">Computed from readings — edit the readings, not the status.</small>}
            </label>
            <label>
              Metric label
              <input
                required
                placeholder="e.g. Pressure"
                value={form.metric}
                onChange={(event) => setForm((f) => ({ ...f, metric: event.target.value }))}
              />
            </label>
            <label>
              Value
              <input
                required
                value={form.value}
                onChange={(event) => setForm((f) => ({ ...f, value: event.target.value }))}
              />
            </label>
            <label>
              Unit
              <input
                placeholder="e.g. bar"
                value={form.unit}
                onChange={(event) => setForm((f) => ({ ...f, unit: event.target.value }))}
              />
            </label>
            <label>
              Alert text (optional)
              <input
                placeholder="e.g. Pressure Low"
                value={form.alert}
                onChange={(event) => setForm((f) => ({ ...f, alert: event.target.value }))}
              />
            </label>
            <button type="submit">{editingId ? "Save Changes" : "Add Equipment"}</button>
          </form>
        </Dialog>
      )}
    </AppLayout>
  );
}
