import { test } from "node:test";
import assert from "node:assert/strict";
import { startMqtt, stopMqtt, mqttStatus, readLog } from "./hardware.js";
import mqttLib from "mqtt";

// Exercises the real subscriber against a real local broker, end to end.
// The embedded broker is used on port 1883, so this test must not run while something else holds it.
test("MQTT: a telemetry message published to the broker reaches the handler", { timeout: 20000 }, async () => {
  const got = [];
  const statuses = [];
  await startMqtt(null, (msg, source) => got.push({ msg, source }), (s) => statuses.push(s));
  // Wait until the subscriber is connected and subscribed.
  for (let i = 0; i < 40 && mqttStatus().status !== "connected"; i++) await new Promise((r) => setTimeout(r, 100));
  assert.equal(mqttStatus().status, "connected");
  await new Promise((r) => setTimeout(r, 300));

  const pub = mqttLib.connect("mqtt://127.0.0.1:1883", { clientId: "test-publisher" });
  await new Promise((r) => pub.on("connect", r));
  const body = JSON.stringify({
    device_id: "ESP32-PUMP-01",
    timestamp: new Date().toISOString(),
    metrics: { temperature: 61.5, vibration_rms: 1.45, discharge_pressure: 2.1, motor_current: 2.35 },
  });
  await new Promise((r) => pub.publish("iiot/pump01/telemetry", body, r));
  await new Promise((r) => pub.publish("iiot/pump01/status", JSON.stringify({ device_id: "ESP32-PUMP-01", connectivity: "ONLINE" }), r));

  for (let i = 0; i < 40 && got.length === 0; i++) await new Promise((r) => setTimeout(r, 100));
  pub.end();
  await stopMqtt();

  assert.equal(got.length, 1, "one telemetry message reached the handler");
  assert.equal(got[0].source, "mqtt");
  assert.equal(got[0].msg.readings.find((r) => r.key === "temperature").value, 61.5);
  assert.equal(statuses.length, 1, "the status message is delivered separately");
  assert.equal(statuses[0].connectivity, "ONLINE");
  assert.ok(readLog("mqtt").some((e) => e.level === "ok"), "the accepted message is logged");
});

test("MQTT: an invalid telemetry message is logged and never reaches the engine", { timeout: 20000 }, async () => {
  const got = [];
  await startMqtt(null, (msg) => got.push(msg), () => {});
  for (let i = 0; i < 40 && mqttStatus().status !== "connected"; i++) await new Promise((r) => setTimeout(r, 100));
  await new Promise((r) => setTimeout(r, 300));
  const pub = mqttLib.connect("mqtt://127.0.0.1:1883", { clientId: "test-publisher-2" });
  await new Promise((r) => pub.on("connect", r));
  await new Promise((r) => pub.publish("iiot/pump01/telemetry", "{not json", r));
  await new Promise((r) => setTimeout(r, 400));
  pub.end();
  await stopMqtt();
  assert.equal(got.length, 0);
  assert.ok(readLog("mqtt").some((e) => e.level === "reject"), "the rejection is visible in the log");
});
