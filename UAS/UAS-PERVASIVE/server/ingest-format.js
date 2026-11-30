// One message format for every hardware source (COM port and MQTT), so the firmware sends the
// same thing over either transport. This module only parses and validates; it never writes.
//
// A message is a single JSON object (DESC 2.3, adapted to the readings this app uses):
//   {"device_id":"ESP32-PUMP-01","timestamp":"2026-11-30T09:00:00.120Z","metrics":{
//      "temperature":42.5,"vibration_rms":1.45,"discharge_pressure":2.10,"motor_current":2.35},
//    "data_source":{"temperature":"PHYSICAL_SENSOR","vibration_rms":"PHYSICAL_SENSOR",
//                   "discharge_pressure":"SIMULATED","motor_current":"SIMULATED"}}
//
// Rules:
//   * timestamp is ISO 8601 (DESC FR-2). It is the sensor's time and drives the duration rules.
//   * each metric must be a finite number inside a plausible range for that quantity.
//   * data_source is optional; when present each value must be PHYSICAL_SENSOR or SIMULATED.
//   * an unknown metric name is rejected, so a typo never silently creates a new reading.

export const METRIC_RANGES = Object.freeze({
  temperature: { min: -55, max: 200 },
  vibration_rms: { min: 0, max: 50 },
  discharge_pressure: { min: 0, max: 20 },
  motor_current: { min: 0, max: 50 },
});

const SOURCES = new Set(["PHYSICAL_SENSOR", "SIMULATED"]);

/**
 * Parses one raw line. Returns { ok: true, message } or { ok: false, error }.
 * `message` is normalised: { deviceId, timestampMs, readings: [{key, value, source}] }.
 */
export function parseMessage(raw) {
  let obj;
  try {
    obj = JSON.parse(String(raw).trim());
  } catch {
    return { ok: false, error: "not JSON" };
  }
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return { ok: false, error: "not an object" };

  const timestampMs = Date.parse(obj.timestamp);
  if (!Number.isFinite(timestampMs)) return { ok: false, error: "timestamp is missing or not ISO 8601" };

  if (!obj.metrics || typeof obj.metrics !== "object") return { ok: false, error: "metrics is missing" };

  const readings = [];
  for (const [key, raw] of Object.entries(obj.metrics)) {
    const range = METRIC_RANGES[key];
    if (!range) return { ok: false, error: `unknown metric "${key}"` };
    const value = typeof raw === "number" ? raw : Number(raw);
    if (!Number.isFinite(value)) return { ok: false, error: `metric "${key}" is not a number` };
    if (value < range.min || value > range.max) {
      return { ok: false, error: `metric "${key}" = ${value} is outside ${range.min}..${range.max}` };
    }
    const source = obj.data_source?.[key];
    if (source !== undefined && !SOURCES.has(source)) {
      return { ok: false, error: `data_source for "${key}" must be PHYSICAL_SENSOR or SIMULATED` };
    }
    readings.push({ key, value, source: source ?? null });
  }
  if (readings.length === 0) return { ok: false, error: "no metrics" };

  return {
    ok: true,
    message: { deviceId: String(obj.device_id ?? "unknown"), timestampMs, readings },
  };
}

/**
 * Splits a byte stream into complete lines, keeping any partial tail for the next chunk.
 * Works for serial ports, which deliver arbitrary chunks.
 */
export function lineSplitter(onLine) {
  let buffer = "";
  return (chunk) => {
    buffer += String(chunk);
    let idx;
    while ((idx = buffer.indexOf("\n")) !== -1) {
      const line = buffer.slice(0, idx).replace(/\r$/, "");
      buffer = buffer.slice(idx + 1);
      if (line.trim() !== "") onLine(line);
    }
  };
}
