// Derives a pump's status from its live readings using the rules in rules.js.
// Pure functions: they never mutate their input and never write data.
// Only pumps (detail.schema === "pump") are evaluated. Other equipment keeps its
// stored status, because DESC defines rules only for the pump.

import { LEVEL, classifyTemperature, classifyVibration, classifyDryRunning, worstLevel } from "./rules.js";

const METRIC_KEYS = ["temperature", "vibration_rms", "discharge_pressure", "motor_current"];

function num(value) {
  if (typeof value === "number") return value;
  if (typeof value === "string" && value.trim() !== "") return Number(value);
  return NaN;
}

function readingsOf(pump) {
  const byKey = Object.fromEntries((pump.detail?.metrics ?? []).filter((m) => m.key).map((m) => [m.key, num(m.value)]));
  return {
    temperature: byKey.temperature,
    vibration: byKey.vibration_rms,
    pressure: byKey.discharge_pressure,
    current: byKey.motor_current,
  };
}

/**
 * Returns { status, statusDerived, results } for one pump.
 * status is the worst level, mapped to the app's vocabulary (Normal / Warning / Critical).
 * If no reading is usable, the stored status is returned unchanged.
 */
export function evaluatePump(pump) {
  const r = readingsOf(pump);
  const results = [
    { key: "temperature", ...classifyTemperature(r.temperature) },
    { key: "vibration_rms", ...classifyVibration(r.vibration) },
    { key: "dry_running", ...classifyDryRunning(r.current, r.pressure) },
  ];
  const usable = results.some((x) => x.level !== null);
  if (!usable) return { status: pump.status, statusDerived: false, results };

  const worst = worstLevel(results);
  const status = worst === LEVEL.CRITICAL ? "Critical" : worst === LEVEL.WARNING ? "Warning" : "Normal";
  return { status, statusDerived: true, results };
}

/**
 * Applies derived status to every pump. Returns a NEW array; the input is untouched.
 * Non-pump equipment is returned as-is.
 */
export function applyDerivedStatus(equipment) {
  return (equipment ?? []).map((item) => {
    if (item.detail?.schema !== "pump") return item;
    const { status, statusDerived, results } = evaluatePump(item);
    return { ...item, status, statusDerived, ruleResults: results };
  });
}

export { METRIC_KEYS };

const SEVERITY_RANK = { Normal: 0, Warning: 1, Critical: 2 };

/**
 * Alarm records to add when a pump's derived status moves UP to Warning or Critical.
 * One record per rule that fired at the new level. Returns [] when the status did not go up,
 * so holding at the same level never creates duplicates.
 * `previousStatus` is the status before this change; `pump` is the pump with the new readings.
 */
export function alarmsForTransition(previousStatus, pump, now) {
  const next = evaluatePump(pump);
  const before = SEVERITY_RANK[previousStatus] ?? 0;
  const after = SEVERITY_RANK[next.status] ?? 0;
  if (!next.statusDerived || after <= before) return [];

  return next.results
    .filter((r) => r.rule && r.level !== "NORMAL")
    .map((r) => ({
      timestamp: now,
      machineId: pump.id,
      machineName: pump.name,
      parameter: PARAMETER_LABEL[r.key] ?? r.key,
      value: valueText(pump, r.key),
      rule: `${r.rule} ${RULE_NAME[r.rule] ?? ""}`.trim(),
      threshold: THRESHOLD_TEXT[r.rule] ?? "—",
      severity: r.level === "CRITICAL" ? "Critical" : "Warning",
      acknowledged: false,
      ackBy: null,
      ackTimestamp: null,
    }));
}

const PARAMETER_LABEL = { temperature: "Temperature", vibration_rms: "Vibration", dry_running: "Dry-running" };
const RULE_NAME = {
  "R-01": "Bearing Warning",
  "R-02": "Severe Overheating",
  "R-03": "Minor Vibration",
  "R-04": "Severe Vibration",
  "R-05": "Dry-Running",
};
const THRESHOLD_TEXT = {
  "R-01": "> 55.0 °C",
  "R-02": "> 70.0 °C",
  "R-03": "> 2.8 mm/s",
  "R-04": "> 4.5 mm/s",
  "R-05": "I > 0.8 A and P < 0.3 bar",
};

function valueText(pump, key) {
  const m = pump.detail?.metrics?.find((x) => x.key === key);
  if (key === "dry_running") {
    const cur = pump.detail?.metrics?.find((x) => x.key === "motor_current");
    const pr = pump.detail?.metrics?.find((x) => x.key === "discharge_pressure");
    return `${cur?.value ?? "—"} A, ${pr?.value ?? "—"} bar`;
  }
  return m ? `${m.value} ${m.unit}` : "—";
}
