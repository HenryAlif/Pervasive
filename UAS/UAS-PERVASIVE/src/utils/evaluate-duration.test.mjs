import { test } from "node:test";
import assert from "node:assert/strict";
import { evaluatePumpAt, emptyState } from "./evaluate.js";

function pump(temperature, extra = {}) {
  return {
    id: "P-101",
    status: "Normal",
    detail: {
      schema: "pump",
      metrics: [
        { key: "temperature", value: String(temperature) },
        { key: "vibration_rms", value: "1.45" },
        { key: "discharge_pressure", value: "2.10" },
        { key: "motor_current", value: "2.35" },
        ...(extra.metrics ?? []),
      ],
    },
  };
}

// Feed a sequence of readings through the duration-aware evaluation.
function feed(readings) {
  let state = emptyState();
  return readings.map(([t, temp]) => {
    const r = evaluatePumpAt(pump(temp), t, state);
    state = r.state;
    return r;
  });
}

test("a 60 °C reading stays Normal for 2.9 s and becomes Warning at 3 s (R-01)", () => {
  const out = feed([[0, 60], [2900, 60], [3000, 60]]);
  assert.equal(out[0].status, "Normal");
  assert.equal(out[1].status, "Normal");
  assert.equal(out[2].status, "Warning");
  assert.deepEqual(out[2].activeRules, ["R-01"]);
});

test("a 75 °C reading becomes Critical after 2 s (R-02), not 3 s", () => {
  const out = feed([[0, 75], [1990, 75], [2000, 75]]);
  assert.equal(out[1].status, "Normal");
  assert.equal(out[2].status, "Critical");
  assert.deepEqual(out[2].activeRules, ["R-02"]);
});

test("a spike that drops back before the duration never reaches Warning", () => {
  const out = feed([[0, 60], [1000, 60], [2000, 45], [3000, 60], [3500, 60]]);
  assert.equal(out.every((r) => r.status === "Normal"), true, "the count restarted at 3000");
});

test("a vibration fault counts immediately (R-04 has no duration in DESC)", () => {
  const p = { ...pump(42.5), detail: { schema: "pump", metrics: [
    { key: "temperature", value: "42.5" }, { key: "vibration_rms", value: "5.0" },
    { key: "discharge_pressure", value: "2.10" }, { key: "motor_current", value: "2.35" },
  ] } };
  const r = evaluatePumpAt(p, 0, emptyState());
  assert.equal(r.status, "Critical");
  assert.deepEqual(r.activeRules, ["R-04"]);
});

test("the temperature state is carried through the whole sequence", () => {
  const out = feed([[0, 60], [3000, 60], [3100, 60]]);
  assert.equal(out[2].status, "Warning", "still Warning one tick after it started");
});
