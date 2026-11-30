import { test } from "node:test";
import assert from "node:assert/strict";
import { parseMessage, lineSplitter } from "./ingest-format.js";

const good = {
  device_id: "ESP32-PUMP-01",
  timestamp: "2026-11-30T09:00:00.120Z",
  metrics: { temperature: 42.5, vibration_rms: 1.45, discharge_pressure: 2.10, motor_current: 2.35 },
  data_source: { temperature: "PHYSICAL_SENSOR", vibration_rms: "PHYSICAL_SENSOR", discharge_pressure: "SIMULATED", motor_current: "SIMULATED" },
};
const line = (o) => JSON.stringify(o);

test("a well-formed message parses into normalised readings", () => {
  const r = parseMessage(line(good));
  assert.equal(r.ok, true);
  assert.equal(r.message.deviceId, "ESP32-PUMP-01");
  assert.equal(r.message.timestampMs, Date.parse("2026-11-30T09:00:00.120Z"));
  assert.equal(r.message.readings.length, 4);
  assert.deepEqual(r.message.readings.find((x) => x.key === "temperature"), { key: "temperature", value: 42.5, source: "PHYSICAL_SENSOR" });
});

test("data_source is optional", () => {
  const { data_source, ...noSource } = good;
  const r = parseMessage(line(noSource));
  assert.equal(r.ok, true);
  assert.equal(r.message.readings[0].source, null);
});

test("garbage and non-objects are rejected, never thrown", () => {
  for (const raw of ["", "not json", "42", "[1,2]", "null"]) {
    const r = parseMessage(raw);
    assert.equal(r.ok, false, `expected rejection for ${JSON.stringify(raw)}`);
  }
});

test("a missing or malformed timestamp is rejected", () => {
  assert.match(parseMessage(line({ ...good, timestamp: undefined })).error, /timestamp/);
  assert.match(parseMessage(line({ ...good, timestamp: "yesterday" })).error, /timestamp/);
});

test("an unknown metric name is rejected instead of creating a reading", () => {
  const r = parseMessage(line({ ...good, metrics: { temperatur: 40 } }));
  assert.match(r.error, /unknown metric "temperatur"/);
});

test("values outside the plausible range are rejected", () => {
  assert.match(parseMessage(line({ ...good, metrics: { temperature: 999 } })).error, /outside/);
  assert.match(parseMessage(line({ ...good, metrics: { vibration_rms: -1 } })).error, /outside/);
});

test("a non-numeric value is rejected; a numeric string is accepted", () => {
  assert.match(parseMessage(line({ ...good, metrics: { temperature: "hot" } })).error, /not a number/);
  assert.equal(parseMessage(line({ ...good, metrics: { temperature: "42.5" } })).ok, true);
});

test("an unknown data_source value is rejected", () => {
  const r = parseMessage(line({ ...good, data_source: { temperature: "GUESS" } }));
  assert.match(r.error, /PHYSICAL_SENSOR or SIMULATED/);
});

test("a serial stream split across chunks yields whole lines only", () => {
  const got = [];
  const feed = lineSplitter((l) => got.push(l));
  feed('{"a":1}\r\n{"b"');
  assert.deepEqual(got, ['{"a":1}']);
  feed(':2}\n\n{"c":3');
  assert.deepEqual(got, ['{"a":1}', '{"b":2}']);
  feed("}\n");
  assert.deepEqual(got, ['{"a":1}', '{"b":2}', '{"c":3}']);
});
