import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { ingest, checkConnectivity, resetLive } from "./engine.js";

// A fresh database with the pump at normal readings, as in db.seed.json.
function freshDb() {
  return {
    equipment: [{
      id: "P-101", name: "Pump", status: "Normal", connectivity: "ONLINE", value: "42.5",
      detail: { schema: "pump", metrics: [
        { key: "temperature", value: "42.5", unit: "°C" },
        { key: "vibration_rms", value: "1.45", unit: "mm/s" },
        { key: "discharge_pressure", value: "2.10", unit: "bar" },
        { key: "motor_current", value: "2.35", unit: "A" },
      ] },
    }],
    alarms: [],
  };
}

const T0 = Date.parse("2026-11-30T09:00:00Z");
const at = (ms) => new Date(T0 + ms).toISOString();

beforeEach(() => resetLive());

test("R-01 creates one alarm exactly when its 3 seconds are reached", () => {
  const db = freshDb();
  const r1 = ingest(db, { key: "temperature", value: 60, timestampMs: T0 }, at(0));
  assert.equal(r1.alarmsCreated, 0);
  const r2 = ingest(db, { key: "temperature", value: 60, timestampMs: T0 + 2990 }, at(2990));
  assert.equal(r2.alarmsCreated, 0, "2.99 s: not yet");
  const r3 = ingest(db, { key: "temperature", value: 60, timestampMs: T0 + 3000 }, at(3000));
  assert.equal(r3.alarmsCreated, 1, "3.00 s: alarm created");
  assert.equal(db.alarms.length, 1);
  assert.match(db.alarms[0].rule, /^R-01 /);
  assert.equal(db.alarms[0].acknowledged, false);
});

test("holding the condition does not create a second alarm (no flood)", () => {
  const db = freshDb();
  for (let t = 0; t <= 60_000; t += 1000) {
    ingest(db, { key: "temperature", value: 60, timestampMs: T0 + t }, at(t));
  }
  assert.equal(db.alarms.length, 1, "one minute at 60 °C still gives one alarm");
});

test("a reading that drops back clears the count; a new run needs the full duration again", () => {
  const db = freshDb();
  ingest(db, { key: "temperature", value: 60, timestampMs: T0 }, at(0));
  ingest(db, { key: "temperature", value: 60, timestampMs: T0 + 2000 }, at(2000));
  ingest(db, { key: "temperature", value: 45, timestampMs: T0 + 2500 }, at(2500));
  const again = ingest(db, { key: "temperature", value: 60, timestampMs: T0 + 3000 }, at(3000));
  assert.equal(again.alarmsCreated, 0, "the run restarted at 3000, so nothing yet");
  assert.equal(db.alarms.length, 0);
});

test("after the alarm is acknowledged, the same fault raises a new one on the next run", () => {
  const db = freshDb();
  for (let t = 0; t <= 3000; t += 1000) ingest(db, { key: "temperature", value: 60, timestampMs: T0 + t }, at(t));
  assert.equal(db.alarms.length, 1);
  db.alarms[0].acknowledged = true;
  ingest(db, { key: "temperature", value: 45, timestampMs: T0 + 4000 }, at(4000));
  for (let t = 5000; t <= 9000; t += 1000) ingest(db, { key: "temperature", value: 60, timestampMs: T0 + t }, at(t));
  assert.equal(db.alarms.length, 2, "a new episode after acknowledgement is a new alarm");
});

test("R-02 creates its own alarm at 2 seconds, separate from R-01", () => {
  const db = freshDb();
  ingest(db, { key: "temperature", value: 75, timestampMs: T0 }, at(0));
  const r = ingest(db, { key: "temperature", value: 75, timestampMs: T0 + 2000 }, at(2000));
  assert.equal(r.alarmsCreated, 1);
  assert.match(db.alarms[0].rule, /^R-02 /);
  assert.equal(db.alarms[0].severity, "Critical");
});

test("R-04 vibration counts at once (no duration in DESC)", () => {
  const db = freshDb();
  const r = ingest(db, { key: "vibration_rms", value: 5.0, timestampMs: T0 }, at(0));
  assert.equal(r.alarmsCreated, 1);
  assert.match(db.alarms[0].rule, /^R-04 /);
});

test("connectivity: no data for more than 10 s marks STALE and raises one R-06 alarm", () => {
  const db = freshDb();
  ingest(db, { key: "vibration_rms", value: 1.4, timestampMs: T0 }, at(0));
  assert.equal(checkConnectivity(db, T0 + 10_000, at(10_000)), false, "exactly 10 s is still online");
  assert.equal(checkConnectivity(db, T0 + 10_001, at(10_001)), true);
  assert.equal(db.equipment[0].connectivity, "STALE");
  assert.match(db.alarms.at(-1).rule, /^R-06 /);
  assert.equal(checkConnectivity(db, T0 + 20_000, at(20_000)), false, "still stale: no second alarm");
  assert.equal(db.alarms.filter((a) => a.rule.startsWith("R-06")).length, 1);
});

test("connectivity recovers: a new reading returns the pump to ONLINE", () => {
  const db = freshDb();
  ingest(db, { key: "vibration_rms", value: 1.4, timestampMs: T0 }, at(0));
  checkConnectivity(db, T0 + 15_000, at(15_000));
  ingest(db, { key: "vibration_rms", value: 1.4, timestampMs: T0 + 16_000 }, at(16_000));
  assert.equal(db.equipment[0].connectivity, "ONLINE");
  assert.equal(checkConnectivity(db, T0 + 16_500, at(16_500)), false);
});

test("an unknown key or pump is reported, not thrown", () => {
  const db = freshDb();
  assert.match(ingest(db, { key: "nope", value: 1, timestampMs: T0 }, at(0)).error, /no metric/);
  db.equipment = [];
  assert.match(ingest(db, { key: "temperature", value: 1, timestampMs: T0 }, at(0)).error, /not found/);
});

test("a legacy open alarm for the same rule does not block the engine's own alarm", () => {
  const db = freshDb();
  // Mirrors the demo seed: an unacknowledged R-01 record entered by hand, no source tag.
  db.alarms.push({ id: "AL-1002", timestamp: at(-1000), machineId: "P-101", machineName: "Pump",
    parameter: "Temperature", value: "61 °C", rule: "R-01 Bearing Warning", threshold: "> 55.0 °C",
    severity: "Warning", acknowledged: false, ackBy: null, ackTimestamp: null });
  ingest(db, { key: "temperature", value: 60, timestampMs: T0 }, at(0));
  const r = ingest(db, { key: "temperature", value: 60, timestampMs: T0 + 3000 }, at(3000));
  assert.equal(r.alarmsCreated, 1, "the engine still raises its own R-01 alarm");
  assert.equal(db.alarms.at(-1).source, "engine");
});
