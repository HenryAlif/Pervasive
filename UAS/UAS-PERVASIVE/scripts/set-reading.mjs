// Sets one live reading on the pump (P-101) in server/db.json, then prints the derived status.
// Usage:  npm run set-reading -- <key> <value>
//   keys: temperature | vibration_rms | discharge_pressure | motor_current
// Values set this way are MANUAL. They are not sensor readings.
// Set DB_PATH to point at a copy when testing, so the real file is not touched.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { evaluatePump } from "../src/utils/evaluate.js";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DB = process.env.DB_PATH || path.join(HERE, "..", "server", "db.json");
const PUMP_ID = "P-101";
const KEYS = {
  temperature: { unit: "°C", min: -55, max: 200 },
  vibration_rms: { unit: "mm/s", min: 0, max: 50 },
  discharge_pressure: { unit: "bar", min: 0, max: 20 },
  motor_current: { unit: "A", min: 0, max: 50 },
};
const DISPLAY_KEY = "temperature"; // the card's headline value

function fail(msg) {
  console.error("set-reading: " + msg);
  process.exit(1);
}

const [key, raw] = process.argv.slice(2);
if (!key || raw === undefined) fail("usage: npm run set-reading -- <key> <value>");
if (!Object.hasOwn(KEYS, key)) fail(`unknown key "${key}". Use one of: ${Object.keys(KEYS).join(", ")}`);
if (typeof raw !== "string" || raw.trim() === "") fail("value is empty");
const value = Number(raw);
if (!Number.isFinite(value)) fail(`value "${raw}" is not a number`);
const { min, max, unit } = KEYS[key];
if (value < min || value > max) fail(`${key} must be between ${min} and ${max} ${unit}; got ${value}`);

// Read, change, validate the whole result, then write once. A failure leaves the file unchanged.
const db = JSON.parse(fs.readFileSync(DB, "utf8"));
const pump = db.equipment.find((e) => e.id === PUMP_ID);
if (!pump) fail(`${PUMP_ID} not found in ${DB}`);

const metric = pump.detail.metrics.find((m) => m.key === key);
if (!metric) fail(`${PUMP_ID} has no metric "${key}"`);

const shown = String(value);
metric.value = shown;
if (key === DISPLAY_KEY) {
  pump.value = shown;
  if (Array.isArray(pump.sparkline)) pump.sparkline = [...pump.sparkline, value].slice(-12);
}

const derived = evaluatePump(pump);
const triggered = derived.results.filter((r) => r.rule).map((r) => `${r.rule} ${r.level}`);

fs.writeFileSync(DB, JSON.stringify(db, null, 2) + "\n");
console.log(`${PUMP_ID}: ${key} = ${shown} ${unit} (manual)`);
console.log(`${PUMP_ID} -> ${derived.status}${triggered.length ? " (" + triggered.join(", ") + ")" : ""}`);
