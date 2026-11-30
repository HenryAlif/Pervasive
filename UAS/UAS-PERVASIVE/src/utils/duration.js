// Duration rules for the pump, applied on top of the point rules in rules.js.
//
// DESC 5.1 says R-01 (temperature above 55.0 °C) must hold for at least 3 seconds before it
// counts, and R-02 (temperature above 70.0 °C) for at least 2 seconds. A single reading cannot
// show how long a condition has lasted, so this module keeps a small state per rule.
//
// Pure: `step` takes the previous state and returns the next one, so it can be tested with a
// virtual clock and reused by the server engine. Nothing here reads the system clock.
//
// The clock is the timestamp of each reading (the time the sensor reported it), not the time
// the server happened to receive it.

export const RULE_DURATION_S = Object.freeze({
  "R-01": 3,
  "R-02": 2,
});

/** A new, empty state: no condition is running. */
export function emptyState() {
  return { since: {} }; // rule id -> ms timestamp when its condition first became true
}

/**
 * Advances the duration state for one reading.
 * `conditions` maps each duration-based rule id to whether its condition is true right now.
 * Returns { state, active }, where `active` is the set of rules that have held long enough.
 */
export function step(prevState, conditions, nowMs) {
  const since = { ...prevState.since };
  const active = new Set();

  for (const [rule, holds] of Object.entries(conditions)) {
    if (!holds) {
      delete since[rule]; // a normal reading resets the count
      continue;
    }
    if (since[rule] === undefined) since[rule] = nowMs;
    const need = RULE_DURATION_S[rule] ?? 0;
    if (nowMs - since[rule] >= need * 1000) active.add(rule);
  }
  return { state: { since }, active };
}

/**
 * True when a rule is one that must hold for a duration. The other rules (R-03, R-04, R-05)
 * are not in DESC with a duration, so they count from the first reading that meets them.
 */
export function requiresDuration(rule) {
  return Object.prototype.hasOwnProperty.call(RULE_DURATION_S, rule);
}
