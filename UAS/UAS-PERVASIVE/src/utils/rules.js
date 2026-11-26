// Monitoring rules from the design (DESC bagian 1.4 and 5.1). Pure functions:
// they classify a reading, they do not read sensors or write data.
// Used by tests and by the report's monitoring logic. Not yet wired to live data.

export const LEVEL = Object.freeze({ NORMAL: "NORMAL", WARNING: "WARNING", CRITICAL: "CRITICAL" });

/** R-01 Overheating: T > 55.0 °C WARNING, T > 70.0 °C CRITICAL. */
export function classifyTemperature(t) {
  if (!Number.isFinite(t)) return { level: null, rule: null };
  if (t > 70.0) return { level: LEVEL.CRITICAL, rule: "R-01" };
  if (t > 55.0) return { level: LEVEL.WARNING, rule: "R-01" };
  return { level: LEVEL.NORMAL, rule: null };
}

/** R-02 Vibration: V_RMS > 2.8 mm/s WARNING, V_RMS > 4.5 mm/s CRITICAL. */
export function classifyVibration(v) {
  if (!Number.isFinite(v)) return { level: null, rule: null };
  if (v > 4.5) return { level: LEVEL.CRITICAL, rule: "R-02" };
  if (v > 2.8) return { level: LEVEL.WARNING, rule: "R-02" };
  return { level: LEVEL.NORMAL, rule: null };
}

/** R-03 Dry-running: I > 0.8 A AND P < 0.3 bar is CRITICAL (DRY_RUNNING). */
export function classifyDryRunning(current, pressure) {
  if (!Number.isFinite(current) || !Number.isFinite(pressure)) return { level: null, rule: null };
  if (current > 0.8 && pressure < 0.3) return { level: LEVEL.CRITICAL, rule: "R-03" };
  return { level: LEVEL.NORMAL, rule: null };
}

/** R-04 Communication loss: no packet for more than 10 s is OFFLINE / STALE. */
export function classifyConnectivity(lastSeenMs, nowMs, staleAfterMs = 10000) {
  if (!Number.isFinite(lastSeenMs) || !Number.isFinite(nowMs)) return { level: null, rule: null };
  return nowMs - lastSeenMs > staleAfterMs
    ? { level: "STALE", rule: "R-04" }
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
