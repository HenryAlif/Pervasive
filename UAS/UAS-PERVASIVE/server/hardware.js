// Hardware transports: a COM port (serial) and an MQTT subscriber. Both are optional, both are
// off by default, and both feed the same engine as Functional Test. Neither stores anything
// itself; each accepted message goes through `onMessage`, which the router wires to the engine.
//
// Degrade gracefully: if a driver is missing or the port is absent, the status says so and the
// rest of the server keeps working.

import { parseMessage, lineSplitter } from "./ingest-format.js";

// ---- Shared log ---------------------------------------------------------------------------
// Each transport keeps a short ring of recent events for the Device Link page.
const LOG_LIMIT = 200;
const logs = { serial: [], mqtt: [] };

export function appendLog(channel, level, text) {
  const list = logs[channel];
  list.unshift({ at: new Date().toISOString(), level, text });
  if (list.length > LOG_LIMIT) list.length = LOG_LIMIT;
}
export function readLog(channel) {
  return [...(logs[channel] ?? [])];
}

// ---- Serial -------------------------------------------------------------------------------
const serial = { port: null, path: null, baudRate: null, status: "disconnected", error: null, lines: 0, lastMessageAt: null };

export function serialStatus() {
  return { status: serial.status, path: serial.path, baudRate: serial.baudRate, error: serial.error, lines: serial.lines, lastMessageAt: serial.lastMessageAt };
}

/** Lists the COM ports the operating system reports. Empty list when there are none. */
export async function listSerialPorts() {
  try {
    const { SerialPort } = await import("serialport");
    const ports = await SerialPort.list();
    return { ok: true, ports: ports.map((p) => ({ path: p.path, manufacturer: p.manufacturer ?? null })) };
  } catch (err) {
    return { ok: false, ports: [], error: `serial driver not available: ${err.message.split("\n")[0]}` };
  }
}

/**
 * Opens a COM port and forwards every valid line to `onMessage`.
 * Invalid lines are logged and dropped; they never reach the engine.
 */
export async function connectSerial(path, baudRate, onMessage) {
  await disconnectSerial();
  let SerialPort;
  try {
    ({ SerialPort } = await import("serialport"));
  } catch (err) {
    serial.status = "error";
    serial.error = `serial driver not available: ${err.message.split("\n")[0]}`;
    appendLog("serial", "error", serial.error);
    return serialStatus();
  }

  serial.path = path;
  serial.baudRate = baudRate;
  serial.error = null;
  const feed = lineSplitter((line) => {
    serial.lines += 1;
    const parsed = parseMessage(line);
    if (!parsed.ok) {
      appendLog("serial", "reject", `${parsed.error}: ${line.slice(0, 120)}`);
      return;
    }
    serial.lastMessageAt = new Date().toISOString();
    appendLog("serial", "ok", line.slice(0, 160));
    onMessage(parsed.message, "serial");
  });

  return new Promise((resolve) => {
    try {
      const port = new SerialPort({ path, baudRate, autoOpen: false });
      serial.port = port;
      port.on("data", (chunk) => feed(chunk));
      port.on("error", (err) => {
        serial.status = "error";
        serial.error = err.message;
        appendLog("serial", "error", err.message);
      });
      port.on("close", () => {
        if (serial.status !== "error") serial.status = "disconnected";
      });
      port.open((err) => {
        if (err) {
          serial.status = "error";
          serial.error = err.message;
          appendLog("serial", "error", `could not open ${path}: ${err.message}`);
        } else {
          serial.status = "connected";
          appendLog("serial", "info", `connected to ${path} at ${baudRate} baud`);
        }
        resolve(serialStatus());
      });
    } catch (err) {
      serial.status = "error";
      serial.error = err.message;
      appendLog("serial", "error", err.message);
      resolve(serialStatus());
    }
  });
}

export async function disconnectSerial() {
  const port = serial.port;
  serial.port = null;
  serial.status = "disconnected";
  if (port && port.isOpen) {
    await new Promise((resolve) => port.close(() => resolve()));
    appendLog("serial", "info", `disconnected from ${serial.path}`);
  }
  return serialStatus();
}

// ---- MQTT ---------------------------------------------------------------------------------
// The broker is optional. When enabled without a MQTT_URL, an embedded Aedes broker listens on
// port 1883 for local testing. With MQTT_URL set, the client connects to that broker instead.
const mqtt = { client: null, broker: null, server: null, status: "disabled", error: null, lastMessageAt: null, messages: 0, topics: [] };
export const MQTT_TOPICS = ["iiot/pump01/telemetry", "iiot/pump01/status"];

export function mqttStatus() {
  return { status: mqtt.status, error: mqtt.error, lastMessageAt: mqtt.lastMessageAt, messages: mqtt.messages, topics: MQTT_TOPICS, embeddedBroker: Boolean(mqtt.broker) };
}

/**
 * Starts the subscriber. `url` is the broker URL; null means run the embedded broker on 1883.
 * Telemetry messages go to `onMessage`; status messages (LWT) only update connectivity.
 */
export async function startMqtt(url, onMessage, onStatus) {
  await stopMqtt();
  mqtt.error = null;
  let mqttLib;
  try {
    mqttLib = await import("mqtt");
  } catch (err) {
    mqtt.status = "error";
    mqtt.error = `mqtt driver not available: ${err.message.split("\n")[0]}`;
    appendLog("mqtt", "error", mqtt.error);
    return mqttStatus();
  }

  let brokerUrl = url;
  if (!url) {
    try {
      // aedes 1.x: the class is a named export, and brokers are created with createBroker().
      // The default export is a migration stub that throws, so it must not be used.
      const { Aedes } = await import("aedes");
      const net = await import("node:net");
      const broker = await Aedes.createBroker();
      const server = net.createServer(broker.handle);
      await new Promise((resolve, reject) => {
        server.once("error", reject);
        server.listen(1883, "0.0.0.0", () => resolve());
      });
      mqtt.broker = broker;
      mqtt.server = server;
      brokerUrl = "mqtt://127.0.0.1:1883";
      appendLog("mqtt", "info", "embedded broker listening on port 1883");
    } catch (err) {
      mqtt.status = "error";
      mqtt.error = `could not start the embedded broker: ${err.message}`;
      appendLog("mqtt", "error", mqtt.error);
      return mqttStatus();
    }
  }

  mqtt.status = "connecting";
  const client = mqttLib.connect(brokerUrl, { clientId: `pervasive-${Math.random().toString(16).slice(2, 8)}`, reconnectPeriod: 2000 });
  mqtt.client = client;
  client.on("connect", () => {
    mqtt.status = "connected";
    appendLog("mqtt", "info", `connected to ${brokerUrl}`);
    client.subscribe(MQTT_TOPICS, (err) => {
      if (err) appendLog("mqtt", "error", `subscribe failed: ${err.message}`);
    });
  });
  client.on("error", (err) => {
    mqtt.error = err.message;
    appendLog("mqtt", "error", err.message);
  });
  client.on("close", () => {
    if (mqtt.status === "connected") mqtt.status = "reconnecting";
  });
  client.on("message", (topic, payload) => {
    mqtt.lastMessageAt = new Date().toISOString();
    mqtt.messages += 1;
    const text = payload.toString();
    if (topic.endsWith("/status")) {
      // Birth / last-will message: {"device_id": "...", "connectivity": "ONLINE" | "OFFLINE"}
      try {
        const s = JSON.parse(text);
        appendLog("mqtt", "info", `status ${s.connectivity ?? "?"} from ${s.device_id ?? "device"}`);
        if (onStatus) onStatus(s);
      } catch {
        appendLog("mqtt", "reject", `status not JSON: ${text.slice(0, 120)}`);
      }
      return;
    }
    const parsed = parseMessage(text);
    if (!parsed.ok) {
      appendLog("mqtt", "reject", `${parsed.error}: ${text.slice(0, 120)}`);
      return;
    }
    appendLog("mqtt", "ok", text.slice(0, 160));
    onMessage(parsed.message, "mqtt");
  });
  return mqttStatus();
}

export async function stopMqtt() {
  if (mqtt.client) {
    await new Promise((resolve) => mqtt.client.end(true, () => resolve()));
    mqtt.client = null;
  }
  if (mqtt.server) {
    await new Promise((resolve) => mqtt.server.close(() => resolve()));
    mqtt.server = null;
  }
  if (mqtt.broker) {
    await new Promise((resolve) => mqtt.broker.close(() => resolve()));
    mqtt.broker = null;
  }
  mqtt.status = "disabled";
  return mqttStatus();
}
