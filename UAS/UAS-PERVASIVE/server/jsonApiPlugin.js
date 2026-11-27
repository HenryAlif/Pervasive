import fs from "node:fs";
import { evaluatePump, alarmsForTransition } from "../src/utils/evaluate.js";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = path.join(__dirname, "db.json");

function readDb() {
  return JSON.parse(fs.readFileSync(dbPath, "utf-8"));
}

function writeDb(db) {
  fs.writeFileSync(dbPath, JSON.stringify(db, null, 2));
}

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", (chunk) => (data += chunk));
    req.on("end", () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on("error", reject);
  });
}

// AL-### ids that do not collide with existing ones, even after deletions.
function nextAlarmId(alarms) {
  const max = alarms.reduce((m, a) => { const n = Number(String(a.id).replace(/^AL-/, "")); return Number.isFinite(n) && n > m ? n : m; }, 1000);
  return `AL-${max + 1}`;
}

function nextId(collection, prefix) {
  const n = collection.length + 1;
  return `${prefix}-${String(n).padStart(3, "0")}`;
}

export default function jsonApiPlugin() {
  return {
    name: "json-api-plugin",
    configureServer(server) {
      server.middlewares.use("/api", async (req, res, next) => {
        const url = new URL(req.url, "http://localhost");
        const segments = url.pathname.split("/").filter(Boolean);

        try {
          if (req.method === "POST" && segments[0] === "login") {
            const { technicianId, password } = await readBody(req);
            const db = readDb();
            const user = db.users.find(
              (u) => u.technicianId.toLowerCase() === String(technicianId || "").toLowerCase(),
            );
            if (!user || user.password !== password) {
              return send(res, 401, { error: "Invalid Technician ID or password." });
            }
            const { password: _pw, ...safeUser } = user;
            return send(res, 200, safeUser);
          }

          if (segments[0] === "users") {
            const technicianId = segments[1];
            const db = readDb();

            if (req.method === "GET" && !technicianId) {
              return send(res, 200, db.users.map(({ password: _pw, ...safe }) => safe));
            }

            if (req.method === "POST" && !technicianId) {
              const body = await readBody(req);
              if (!body.technicianId || !body.password) {
                return send(res, 400, { error: "Technician ID and password are required." });
              }
              if (db.users.some((u) => u.technicianId.toLowerCase() === body.technicianId.toLowerCase())) {
                return send(res, 409, { error: "Technician ID already exists." });
              }
              db.users.push(body);
              writeDb(db);
              const { password: _pw, ...safe } = body;
              return send(res, 201, safe);
            }

            if (req.method === "PATCH" && technicianId) {
              const index = db.users.findIndex((u) => u.technicianId === technicianId);
              if (index === -1) return send(res, 404, { error: "Not found" });
              const patch = await readBody(req);
              if (!patch.password) delete patch.password;
              db.users[index] = { ...db.users[index], ...patch };
              writeDb(db);
              const { password: _pw, ...safe } = db.users[index];
              return send(res, 200, safe);
            }

            if (req.method === "DELETE" && technicianId) {
              if (db.users.length <= 1) {
                return send(res, 400, { error: "Cannot delete the last remaining user." });
              }
              const index = db.users.findIndex((u) => u.technicianId === technicianId);
              if (index === -1) return send(res, 404, { error: "Not found" });
              db.users.splice(index, 1);
              writeDb(db);
              return send(res, 200, { ok: true });
            }
          }

          if (segments[0] === "settings") {
            const db = readDb();
            if (req.method === "GET") return send(res, 200, db.settings);
            if (req.method === "PATCH") {
              const patch = await readBody(req);
              db.settings = { ...db.settings, ...patch };
              writeDb(db);
              return send(res, 200, db.settings);
            }
          }

          // Functional Test: advances the pump's simulated readings one step at a time.
          // Only Management and Maintenance/Reliability Engineer may call these routes.
          if (segments[0] === "functional-test") {
            const technicianId = String(req.headers["x-technician-id"] || "");
            const caller = readDb().users.find((u) => u.technicianId === technicianId);
            const allowed = caller && (caller.role === "Management" || caller.role === "Maintenance / Reliability Engineer");
            if (!allowed) return send(res, 403, { error: "Functional Test is limited to Management and Engineer accounts." });

            if (req.method === "POST" && segments[1] === "step") {
              const { key, value } = await readBody(req);
              const PUMP = "P-101";
              const allowedKeys = ["temperature", "vibration_rms", "discharge_pressure", "motor_current"];
              if (!allowedKeys.includes(key)) return send(res, 400, { error: `unknown key "${key}"` });
              const next = Number(value);
              if (!Number.isFinite(next)) return send(res, 400, { error: "value must be a number" });
              const db = readDb();
              const pump = db.equipment.find((e) => e.id === PUMP);
              if (!pump) return send(res, 404, { error: `${PUMP} not found` });
              const metric = pump.detail.metrics.find((m) => m.key === key);
              if (!metric) return send(res, 404, { error: `${PUMP} has no metric "${key}"` });
              // Status before this change: stored from the last step, or derived from the readings.
              const previous = pump.lastDerivedStatus ?? evaluatePump(pump).status;
              metric.value = String(next);
              if (key === "temperature") pump.value = String(next);
              const derived = evaluatePump(pump);
              pump.lastDerivedStatus = derived.status;
              // Functional Test creates an alarm only when the status goes UP, once per transition.
              const created = alarmsForTransition(previous, pump, new Date().toISOString());
              for (const a of created) {
                a.id = nextAlarmId(db.alarms);
                db.alarms.push(a);
              }
              writeDb(db);
              return send(res, 200, { key, value: next, status: derived.status, alarmsCreated: created.length });
            }

            if (req.method === "POST" && segments[1] === "reset") {
              const seedPath = path.join(__dirname, "db.seed.json");
              const seed = JSON.parse(fs.readFileSync(seedPath, "utf-8"));
              writeDb(seed);
              return send(res, 200, { ok: true });
            }
            return send(res, 404, { error: "Unknown functional-test route" });
          }

          if (segments[0] === "equipment" || segments[0] === "alarms") {
            const collectionName = segments[0];
            const id = segments[1];
            const db = readDb();
            const collection = db[collectionName];

            if (req.method === "GET" && !id) {
              return send(res, 200, collection);
            }

            if (req.method === "POST" && !id) {
              const body = await readBody(req);
              const record = { ...body, id: body.id || nextId(collection, collectionName === "equipment" ? "EQ" : "AL") };
              collection.push(record);
              writeDb(db);
              return send(res, 201, record);
            }

            if (req.method === "PATCH" && id) {
              const index = collection.findIndex((item) => item.id === id);
              if (index === -1) return send(res, 404, { error: "Not found" });
              const patch = await readBody(req);
              collection[index] = { ...collection[index], ...patch };
              writeDb(db);
              return send(res, 200, collection[index]);
            }

            if (req.method === "DELETE" && id) {
              const index = collection.findIndex((item) => item.id === id);
              if (index === -1) return send(res, 404, { error: "Not found" });
              const [removed] = collection.splice(index, 1);
              writeDb(db);
              return send(res, 200, removed);
            }
          }

          return send(res, 404, { error: "Unknown API route" });
        } catch (err) {
          return send(res, 500, { error: err.message });
        }
      });
    },
  };
}
