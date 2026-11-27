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
