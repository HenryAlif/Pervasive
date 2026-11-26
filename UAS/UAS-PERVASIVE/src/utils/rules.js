// Monitoring rules from DESC bagian 5.1 (Alarm Decision Matrix), R-01 to R-06.
// Pure functions: they classify one reading and return the rule that fired.
// They do not read sensors or write data. Not yet wired to live data.
//
// Not implemented here: the duration conditions in DESC 5.1 (R-01 needs the
// condition to hold for at least 3 s, R-02 for at least 2 s). A pure function
// has no memory of previous readings, so duration is enforced by the caller.

export const LEVEL = Object.freeze({ NORMAL: "NORMAL", WARNING: "WARNING", CRITICAL: "CRITICAL" });

export const RULE = Object.freeze({
  R01_BEARING_WARNING: "R-01",
  R02_SEVERE_OVERHEATING: "R-02",
  R03_MINOR_VIBRATION: "R-03",
  R04_SEVERE_VIBRATION: "R-04",
  R05_DRY_RUNNING: "R-05",
  R06_COMMUNICATION_LOSS: "R-06",
});

const NONE = Object.freeze({ level: null, rule: null });
const NORMAL_RESULT = Object.freeze({ level: LEVEL.NORMAL, rule: null });

/** R-01 Bearing warning: T > 55.0 °C → WARNING. */
/** R-02 Severe overheating: T > 70.0 °C → CRITICAL (takes precedence). */
export function classifyTemperature(t) {
  if (!Number.isFinite(t)) return NONE;
  if (t > 70.0) return { level: LEVEL.CRITICAL, rule: RULE.R02_SEVERE_OVERHEATING };
  if (t > 55.0) return { level: LEVEL.WARNING, rule: RULE.R01_BEARING_WARNING };
  return NORMAL_RESULT;
}

/** R-03 Minor vibration: V_RMS > 2.8 mm/s → WARNING. */
/** R-04 Severe vibration: V_RMS > 4.5 mm/s → CRITICAL (takes precedence). */
export function classifyVibration(v) {
  if (!Number.isFinite(v)) return NONE;
  if (v > 4.5) return { level: LEVEL.CRITICAL, rule: RULE.R04_SEVERE_VIBRATION };
  if (v > 2.8) return { level: LEVEL.WARNING, rule: RULE.R03_MINOR_VIBRATION };
  return NORMAL_RESULT;
}

/** R-05 Dry-running: I > 0.8 A AND P < 0.3 bar → CRITICAL (highest priority). */
export function classifyDryRunning(current, pressure) {
  if (!Number.isFinite(current) || !Number.isFinite(pressure)) return NONE;
  if (current > 0.8 && pressure < 0.3) return { level: LEVEL.CRITICAL, rule: RULE.R05_DRY_RUNNING };
  return NORMAL_RESULT;
}

/** R-06 Communication loss: no packet for more than 10 s → OFFLINE (STALE DATA). */
export function classifyConnectivity(lastSeenMs, nowMs, staleAfterMs = 10000) {
  if (!Number.isFinite(lastSeenMs) || !Number.isFinite(nowMs)) return NONE;
  return nowMs - lastSeenMs > staleAfterMs
    ? { level: "OFFLINE", rule: RULE.R06_COMMUNICATION_LOSS }
    : { level: "ONLINE", rule: null };
}

/** Worst level across a set of results (CRITICAL > WARNING > NORMAL). */
export function worstLevel(results) {
  const order = { [LEVEL.CRITICAL]: 2, [LEVEL.WARNING]: 1, [LEVEL.NORMAL]: 0 };
  let worst = LEVEL.NORMAL;
  for (const r of results) {
    if (r.level && order[r.level] > order[worst]) worst = r.level;
  }
  return worst;
}
