// Device Link: the server side of the COM port and MQTT transports.
//
// Both transports feed the same `ingest` as Functional Test, so a reading from a microcontroller
// is evaluated exactly like a simulated one (durations, duplicate checks, alarms, connectivity).
// This module owns the configuration (saved in device-link.config.json, git-ignored) and the
// on/off switch that decides whether incoming readings are applied or only logged.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { store } from "./db.js";
import { ingest } from "./engine.js";
import {
  listSerialPorts, connectSerial, disconnectSerial, serialStatus,
  startMqtt, stopMqtt, mqttStatus, MQTT_TOPICS, readLog,
} from "./hardware.js";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CONFIG_PATH = path.join(HERE, "device-link.config.json");

const DEFAULTS = Object.freeze({
  serial: { path: null, baudRate: 115200 },
  mqtt: { enabled: false, url: null },
  ingestEnabled: true,
});

export function readConfig() {
  try {
    const raw = JSON.parse(fs.readFileSync(CONFIG_PATH, "utf-8"));
    return { ...structuredClone(DEFAULTS), ...raw, serial: { ...DEFAULTS.serial, ...raw.serial }, mqtt: { ...DEFAULTS.mqtt, ...raw.mqtt } };
  } catch {
    return structuredClone(DEFAULTS);
  }
}

function writeConfig(config) {
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2) + "\n");
}

// Applies one parsed message (from either transport) to the pump, or drops it if ingest is off.
function applyMessage(message, source) {
  const config = readConfig();
  if (!config.ingestEnabled) return;
  const stamp = new Date().toISOString();
  store.update((db) => {
    for (const reading of message.readings) {
      const result = ingest(db, { key: reading.key, value: reading.value, timestampMs: message.timestampMs, source: reading.source }, stamp);
      if (result.error) {
        // Logged, not thrown: one unknown metric must not stop the rest of the message.
        console.warn(`[device-link] ${source}: ${result.error}`);
      }
    }
  });
}

// The firmware's birth/last-will message. A device that says OFFLINE is not trusted until it
// reports again; the R-06 timer raises the communication alarm once data stops arriving.
function onDeviceStatus(s) {
  if (s?.connectivity === "OFFLINE") {
    console.warn(`[device-link] ${s.device_id ?? "device"} reported OFFLINE`);
  }
}

/** Starts whatever the saved configuration asks for. Called once when the dev server starts. */
export async function restoreDeviceLink() {
  const config = readConfig();
  if (config.mqtt.enabled) await startMqtt(config.mqtt.url, applyMessage, onDeviceStatus);
  if (config.serial.path) await connectSerial(config.serial.path, config.serial.baudRate, applyMessage);
}

export function deviceLinkState() {
  const config = readConfig();
  return {
    ingestEnabled: config.ingestEnabled,
    serial: serialStatus(),
    mqtt: { ...mqttStatus(), enabled: config.mqtt.enabled, url: config.mqtt.url },
    topics: MQTT_TOPICS,
  };
}

export async function listPorts() {
  return listSerialPorts();
}

export async function connectSerialPort(portPath, baudRate) {
  if (!portPath || typeof portPath !== "string") return { error: "port is required" };
  const rate = Number(baudRate ?? 115200);
  if (!Number.isInteger(rate) || rate < 300 || rate > 921600) return { error: "baudRate must be an integer between 300 and 921600" };
  const config = readConfig();
  config.serial = { path: portPath, baudRate: rate };
  writeConfig(config);
  return { status: await connectSerial(portPath, rate, applyMessage) };
}

export async function disconnectSerialPort() {
  const config = readConfig();
  config.serial = { ...config.serial, path: null };
  writeConfig(config);
  return { status: await disconnectSerial() };
}

export async function setMqtt({ enabled, url }) {
  const config = readConfig();
  const nextUrl = typeof url === "string" && url.trim() !== "" ? url.trim() : null;
  if (nextUrl && !/^mqtts?:\/\//.test(nextUrl)) return { error: "url must start with mqtt:// or mqtts://" };
  config.mqtt = { enabled: Boolean(enabled), url: nextUrl };
  writeConfig(config);
  if (config.mqtt.enabled) {
    return { status: await startMqtt(nextUrl, applyMessage, onDeviceStatus) };
  }
  return { status: await stopMqtt() };
}

export function setIngest(enabled) {
  const config = readConfig();
  config.ingestEnabled = Boolean(enabled);
  writeConfig(config);
  return { ingestEnabled: config.ingestEnabled };
}

export function deviceLog(channel) {
  return readLog(channel === "mqtt" ? "mqtt" : "serial");
}
