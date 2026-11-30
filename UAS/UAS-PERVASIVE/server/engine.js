// Ingest engine: every reading, whatever its source (Functional Test, serial, MQTT, or a
// command-line script), goes through `ingest`. That is the single place where a reading is
// evaluated, timed, stored, and turned into alarms, so the rules cannot drift between sources.
//
// Alarms (DESC 5.1 and 6.2):
//   * A rule that becomes active creates one alarm.
//   * If an unacknowledged alarm for the same machine and rule already exists, nothing is added.
//     This stops a fault that persists for an hour from flooding the list.
//   * A rule that stops being active does not create anything; the alarm stays until acknowledged.
//   * R-06 (no data for more than 10 seconds) is raised by `checkConnectivity`, not by a reading.

import { evaluatePumpAt, emptyState } from "../src/utils/evaluate.js";
import { RULE } from "../src/utils/rules.js";

const RULE_TEXT = {
  [RULE.R01_BEARING_WARNING]: { name: "Bearing Warning", threshold: "> 55.0 °C", severity: "Warning", parameter: "Temperature" },
  [RULE.R02_SEVERE_OVERHEATING]: { name: "Severe Overheating", threshold: "> 70.0 °C", severity: "Critical", parameter: "Temperature" },
  [RULE.R03_MINOR_VIBRATION]: { name: "Minor Vibration", threshold: "> 2.8 mm/s", severity: "Warning", parameter: "Vibration" },
  [RULE.R04_SEVERE_VIBRATION]: { name: "Severe Vibration", threshold: "> 4.5 mm/s", severity: "Critical", parameter: "Vibration" },
  [RULE.R05_DRY_RUNNING]: { name: "Dry-Running", threshold: "I > 0.8 A and P < 0.3 bar", severity: "Critical", parameter: "Current and pressure" },
  [RULE.R06_COMMUNICATION_LOSS]: { name: "Communication Loss", threshold: "no data > 10 s", severity: "Warning", parameter: "Connectivity" },
};

// Per-pump memory: duration state and the last time data arrived. Kept in memory because it
// describes the live stream; the database keeps the results (alarms, status, last values).
const live = new Map(); // pumpId -> { durationState, lastSeenMs, connected }

function liveFor(pumpId) {
  if (!live.has(pumpId)) live.set(pumpId, { durationState: emptyState(), lastSeenMs: null, connected: true });
  return live.get(pumpId);
}

export function resetLive() {
  live.clear();
}

/** Alarm record for a rule that just became active on a machine. */
function alarmFor(pump, rule, level, valueText, nowIso) {
  const info = RULE_TEXT[rule] ?? { name: rule, threshold: "—", severity: level === "CRITICAL" ? "Critical" : "Warning", parameter: "—" };
  return {
    timestamp: nowIso,
    machineId: pump.id,
    machineName: pump.name,
    parameter: info.parameter,
    value: valueText,
    rule: `${rule} ${info.name}`,
    threshold: info.threshold,
    severity: info.severity,
    acknowledged: false,
    ackBy: null,
    ackTimestamp: null,
    // Marks alarms this engine created, so the duplicate check never counts hand-entered ones.
    source: "engine",
  };
}

/** True when an open (unacknowledged) alarm already covers this machine and rule. */
// Only alarms the engine itself created count. Hand-entered or legacy alarms never block the
// engine, otherwise an old open record would silence a real fault.
function isDuplicate(alarms, machineId, rule) {
  return alarms.some((a) => a.source === "engine" && a.machineId === machineId && !a.acknowledged && typeof a.rule === "string" && a.rule.startsWith(`${rule} `));
}

/**
 * Applies one reading to the pump in `db` (mutating it inside `store.update`).
 * `reading` is { key, value, timestampMs }. Returns what changed.
 */
export function ingest(db, reading, nowIso = new Date().toISOString()) {
  const pump = db.equipment.find((e) => e.id === "P-101");
  if (!pump) return { error: "P-101 not found" };
  const metric = pump.detail.metrics.find((m) => m.key === reading.key);
  if (!metric) return { error: `P-101 has no metric "${reading.key}"` };

  const timestampMs = Number.isFinite(reading.timestampMs) ? reading.timestampMs : Date.parse(nowIso);
  const memory = liveFor(pump.id);
  const previousStatus = pump.lastDerivedStatus ?? pump.status;
  const prevActive = memory.activeRules ?? [];

  metric.value = String(reading.value);
  if (reading.key === "temperature") pump.value = String(reading.value);
  memory.lastSeenMs = timestampMs;
  pump.connectivity = "ONLINE";
  pump.lastSeen = new Date(timestampMs).toISOString();

  const evaluation = evaluatePumpAt(pump, timestampMs, memory.durationState);
  memory.durationState = evaluation.state;
  memory.activeRules = evaluation.activeRules;
  // The engine is the single source of truth for status. It already applied the duration rules,
  // which the browser cannot do, so the stored status is written here and shown as-is.
  pump.lastDerivedStatus = evaluation.status;
  pump.status = evaluation.status;
  pump.statusDerived = evaluation.statusDerived;

  // A rule that just became active creates one alarm (unless an open one already covers it).
  const newlyActive = evaluation.activeRules.filter((r) => !prevActive.includes(r));
  const created = [];
  for (const rule of newlyActive) {
    if (isDuplicate(db.alarms, pump.id, rule)) continue;
    const row = evaluation.results.find((r) => r.rule === rule);
    const alarm = alarmFor(pump, rule, row?.level, valueFor(pump, rule), nowIso);
    alarm.id = nextAlarmId(db.alarms);
    db.alarms.push(alarm);
    created.push(alarm);
  }

  return {
    status: evaluation.status,
    previousStatus,
    activeRules: evaluation.activeRules,
    alarmsCreated: created.length,
    statusChanged: previousStatus !== evaluation.status,
  };
}

/**
 * R-06: marks the pump STALE and raises one alarm when no data has arrived for more than 10 s.
 * Called on a timer. Returns true if it changed anything.
 */
export function checkConnectivity(db, nowMs, nowIso = new Date(nowMs).toISOString()) {
  const pump = db.equipment.find((e) => e.id === "P-101");
  if (!pump) return false;
  const memory = liveFor(pump.id);
  if (memory.lastSeenMs === null) return false;
  const stale = nowMs - memory.lastSeenMs > 10_000;
  if (stale && pump.connectivity !== "STALE") {
    pump.connectivity = "STALE";
    if (!isDuplicate(db.alarms, pump.id, RULE.R06_COMMUNICATION_LOSS)) {
      const alarm = alarmFor(pump, RULE.R06_COMMUNICATION_LOSS, "WARNING", "no data", nowIso);
      alarm.id = nextAlarmId(db.alarms);
      db.alarms.push(alarm);
    }
    return true;
  }
  if (!stale && pump.connectivity === "STALE") {
    pump.connectivity = "ONLINE";
    return true;
  }
  return false;
}

function valueFor(pump, rule) {
  const get = (k) => pump.detail.metrics.find((m) => m.key === k);
  if (rule === RULE.R05_DRY_RUNNING) return `${get("motor_current")?.value ?? "—"} A, ${get("discharge_pressure")?.value ?? "—"} bar`;
  if (rule === RULE.R01_BEARING_WARNING || rule === RULE.R02_SEVERE_OVERHEATING) return `${get("temperature")?.value ?? "—"} °C`;
  if (rule === RULE.R03_MINOR_VIBRATION || rule === RULE.R04_SEVERE_VIBRATION) return `${get("vibration_rms")?.value ?? "—"} mm/s`;
  return "—";
}

function nextAlarmId(alarms) {
  const max = alarms.reduce((m, a) => {
    const n = Number(String(a.id).replace(/^AL-/, ""));
    return Number.isFinite(n) && n > m ? n : m;
  }, 1000);
  return `AL-${max + 1}`;
}

/**
 * How long each duration rule has been held so far, for the Functional Test countdown.
 * `elapsedS` counts from the first reading that met the condition; `active` means the rule
 * has already reached its required duration and counts toward the status.
 */
export function durationProgress(pumpId = "P-101") {
  const memory = liveFor(pumpId);
  const now = memory.lastSeenMs;
  const since = memory.durationState?.since ?? {};
  const out = {};
  for (const [rule, need] of Object.entries({ "R-01": 3, "R-02": 2 })) {
    const start = since[rule];
    const elapsedS = start === undefined || now === null ? 0 : Math.max(0, (now - start) / 1000);
    out[rule] = { requiredS: need, elapsedS: Math.round(elapsedS * 10) / 10, active: (memory.activeRules ?? []).includes(rule) };
  }
  return out;
}
