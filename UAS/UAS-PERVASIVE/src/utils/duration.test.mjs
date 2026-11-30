import { test } from "node:test";
import assert from "node:assert/strict";
import { emptyState, step, requiresDuration, RULE_DURATION_S } from "./duration.js";

// Drive a sequence of (timeMs, holds) readings for one rule and return the active set after each.
function run(rule, readings) {
  let state = emptyState();
  return readings.map(([t, holds]) => {
    const r = step(state, { [rule]: holds }, t);
    state = r.state;
    return r.active.has(rule);
  });
}

test("R-01 needs 3 seconds: 2.99 s is not enough, 3.00 s is", () => {
  const out = run("R-01", [[0, true], [2990, true], [3000, true]]);
  assert.deepEqual(out, [false, false, true]);
});

test("R-02 needs 2 seconds: 1.99 s is not enough, 2.00 s is", () => {
  const out = run("R-02", [[0, true], [1990, true], [2000, true]]);
  assert.deepEqual(out, [false, false, true]);
});

test("a single high reading never triggers a duration rule", () => {
  assert.deepEqual(run("R-01", [[0, true]]), [false]);
});

test("a normal reading in the middle resets the count", () => {
  const out = run("R-01", [[0, true], [2000, true], [2500, false], [3000, true], [5900, true]]);
  // Restarted at 3000, so 5900 is only 2.9 s into the new run.
  assert.deepEqual(out, [false, false, false, false, false]);
  const out2 = run("R-01", [[0, true], [2500, false], [3000, true], [6000, true]]);
  assert.equal(out2[3], true, "3.0 s after the restart is enough");
});

test("the clock is the reading timestamp: a late delivery does not extend a condition", () => {
  // The sensor reports at 0 and 3000 ms even if the server handles them 10 s apart.
  const out = run("R-01", [[0, true], [3000, true]]);
  assert.equal(out[1], true);
});

test("holds are independent per rule", () => {
  let state = emptyState();
  const a = step(state, { "R-01": true, "R-02": false }, 0); state = a.state;
  const b = step(state, { "R-01": true, "R-02": true }, 3000);
  assert.equal(b.active.has("R-01"), true);
  assert.equal(b.active.has("R-02"), false, "R-02 only just started");
});

test("requiresDuration is true only for the two DESC rules that have a duration", () => {
  assert.equal(requiresDuration("R-01"), true);
  assert.equal(requiresDuration("R-02"), true);
  assert.equal(requiresDuration("R-03"), false);
  assert.equal(requiresDuration("R-04"), false);
  assert.equal(requiresDuration("R-05"), false);
  assert.equal(requiresDuration("toString"), false, "prototype keys are not rules");
});

test("durations match DESC 5.1", () => {
  assert.deepEqual(RULE_DURATION_S, { "R-01": 3, "R-02": 2 });
});
