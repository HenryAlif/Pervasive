import { test } from "node:test";
import assert from "node:assert/strict";
import { lineSplitter, parseMessage } from "./ingest-format.js";
import { ingest, resetLive } from "./engine.js";

// Device Link feeds lines through the same parser and engine as Functional Test. These tests
// cover that path without a COM port: the serial feed is driven with raw chunks.

const seedPump = () => ({
  equipment: [{ id: "P-101", name: "Pump", status: "Normal", connectivity: "ONLINE", value: "42.5",
    detail: { schema: "pump", metrics: [
      { key: "temperature", value: "42.5", unit: "°C" }, { key: "vibration_rms", value: "1.45", unit: "mm/s" },
      { key: "discharge_pressure", value: "2.10", unit: "bar" }, { key: "motor_current", value: "2.35", unit: "A" },
    ] } }],
  alarms: [],
});

test("serial: chunks split mid-line are reassembled and each line reaches the engine", () => {
  resetLive();
  const db = seedPump();
  const seen = [];
  const feed = lineSplitter((line) => {
    const parsed = parseMessage(line);
    if (parsed.ok) for (const r of parsed.message.readings) seen.push(ingest(db, { ...r, timestampMs: parsed.message.timestampMs }, new Date(parsed.message.timestampMs).toISOString()));
  });
  const line = JSON.stringify({ device_id: "ESP32-PUMP-01", timestamp: "2026-11-30T09:00:00.000Z",
    metrics: { temperature: 60 } }) + "\n";
  feed(line.slice(0, 20));
  feed(line.slice(20));
  assert.equal(seen.length, 1, "one complete line, one reading");
  assert.equal(db.equipment[0].detail.metrics[0].value, "60");
});

test("serial: a garbled line is rejected before it can touch the database", () => {
  resetLive();
  const db = seedPump();
  const before = JSON.stringify(db);
  const parsed = parseMessage("{not json");
  assert.equal(parsed.ok, false);
  assert.equal(JSON.stringify(db), before);
});

test("R-01 raised from a serial-style stream after exactly 3 s of device time", () => {
  resetLive();
  const db = seedPump();
  const T0 = Date.parse("2026-11-30T09:00:00Z");
  let created = 0;
  for (let s = 0; s <= 3; s += 1) {
    const ts = new Date(T0 + s * 1000).toISOString();
    const msg = parseMessage(JSON.stringify({ device_id: "ESP32-PUMP-01", timestamp: ts, metrics: { temperature: 60 } }));
    for (const r of msg.message.readings) created += ingest(db, { ...r, timestampMs: msg.message.timestampMs }, ts).alarmsCreated;
  }
  assert.equal(created, 1);
  assert.match(db.alarms[0].rule, /^R-01 /);
});
