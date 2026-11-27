import { test } from "node:test";
import assert from "node:assert/strict";
import { evaluatePump, applyDerivedStatus } from "./evaluate.js";

// Minimal pump in the shape of db.json. Only the four metrics matter here.
function pump({ temperature = "42.5", vibration_rms = "1.45", discharge_pressure = "2.10", motor_current = "2.35", status = "Normal" } = {}) {
  return {
    id: "P-101",
    status,
    detail: {
      schema: "pump",
      metrics: [
        { key: "temperature", value: temperature },
        { key: "vibration_rms", value: vibration_rms },
        { key: "discharge_pressure", value: discharge_pressure },
        { key: "motor_current", value: motor_current },
      ],
    },
  };
}

test("normal readings give Normal", () => {
  const r = evaluatePump(pump());
  assert.equal(r.status, "Normal");
  assert.equal(r.statusDerived, true);
});

test("temperature boundaries follow R-01 and R-02", () => {
  assert.equal(evaluatePump(pump({ temperature: "55" })).status, "Normal", "exactly 55 is still normal");
  assert.equal(evaluatePump(pump({ temperature: "55.1" })).status, "Warning");
  assert.equal(evaluatePump(pump({ temperature: "70" })).status, "Warning", "exactly 70 is still warning");
  assert.equal(evaluatePump(pump({ temperature: "71" })).status, "Critical");
});

test("vibration boundaries follow R-03 and R-04", () => {
  assert.equal(evaluatePump(pump({ vibration_rms: "2.9" })).status, "Warning");
  assert.equal(evaluatePump(pump({ vibration_rms: "4.5" })).status, "Warning", "exactly 4.5 is still warning");
  assert.equal(evaluatePump(pump({ vibration_rms: "4.6" })).status, "Critical");
});

test("dry-running (R-05) needs high current AND low pressure", () => {
  assert.equal(evaluatePump(pump({ motor_current: "2.0", discharge_pressure: "0.2" })).status, "Critical");
  assert.equal(evaluatePump(pump({ motor_current: "2.0", discharge_pressure: "0.5" })).status, "Normal");
});

test("the worst level wins across parameters", () => {
  const r = evaluatePump(pump({ temperature: "60", vibration_rms: "5" }));
  assert.equal(r.status, "Critical", "warning temperature does not hide critical vibration");
});

test("string numbers from db.json are accepted", () => {
  assert.equal(evaluatePump(pump({ temperature: "  72  " })).status, "Critical");
});

test("when no reading is usable, the stored status is kept", () => {
  const r = evaluatePump(pump({ temperature: "", vibration_rms: "abc", discharge_pressure: undefined, motor_current: null, status: "Warning" }));
  assert.equal(r.status, "Warning");
  assert.equal(r.statusDerived, false);
});

test("applyDerivedStatus leaves non-pump equipment untouched", () => {
  const g01 = { id: "G-01", status: "Normal", detail: { schema: undefined, metrics: [{ label: "Pressure", value: "0.8" }] } };
  const [out] = applyDerivedStatus([g01]);
  assert.equal(out.status, "Normal", "G-01 keeps its stored status even with 0.8 bar");
  assert.equal(out, g01, "non-pump item is returned as the same object");
});

test("applyDerivedStatus does not mutate its input", () => {
  const input = [pump({ temperature: "80" })];
  const before = JSON.stringify(input);
  const out = applyDerivedStatus(input);
  assert.equal(JSON.stringify(input), before);
  assert.equal(out[0].status, "Critical");
  assert.notEqual(out[0], input[0]);
});

test("ruleResults names the rule that fired", () => {
  const r = evaluatePump(pump({ temperature: "75" }));
  const t = r.results.find((x) => x.key === "temperature");
  assert.equal(t.rule, "R-02");
  assert.equal(t.level, "CRITICAL");
});
