// Sets one reading on the pump (P-101) through the same engine the app uses, then prints the status.
// Usage:  npm run set-reading -- <key> <value>
//   keys: temperature | vibration_rms | discharge_pressure | motor_current
//
// The reading goes through `ingest` (server/engine.js), so status, durations, connectivity and
// alarms are updated exactly as they are for Functional Test and Device Link. A single call is one
// reading: R-01 and R-02 need the condition to hold for 3 s and 2 s, so one call alone cannot raise
// them. Run it repeatedly (with a timestamp that moves forward) to see a duration rule fire.
//
// Set DB_PATH to point at a copy when testing, so the real file is not touched.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createStore } from "../server/db.js";
import { ingest } from "../server/engine.js";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DB = process.env.DB_PATH || path.join(HERE, "..", "server", "db.json");
const PUMP_ID = "P-101";
const KEYS = {
  temperature: { unit: "°C", min: -55, max: 200 },
  vibration_rms: { unit: "mm/s", min: 0, max: 50 },
  discharge_pressure: { unit: "bar", min: 0, max: 20 },
  motor_current: { unit: "A", min: 0, max: 50 },
};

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

const store = createStore(DB);
let result;
try {
  result = store.update((db) => ingest(db, { key, value, timestampMs: Date.now() }, new Date().toISOString()));
} catch (err) {
  fail(`could not update ${DB}: ${err.message}`);
}
if (result.error) fail(result.error);

const triggered = result.activeRules.length ? ` (${result.activeRules.join(", ")})` : "";
console.log(`${PUMP_ID}: ${key} = ${value} ${unit}`);
console.log(`${PUMP_ID} -> ${result.status}${triggered}, alarms created: ${result.alarmsCreated}`);
