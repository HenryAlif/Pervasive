// Development API served by Vite. Data lives in server/db.json (see db.js).
//
// Rules this file follows:
//   1. The body is read first (`await`), and only then is the data touched.
//   2. Each write is one synchronous `store.update(...)`, so concurrent requests cannot
//      interleave a read and a write (no lost updates).
//   3. Every route except login needs a signed session token (Authorization: Bearer ...).
//      The role comes from the verified token, never from a client header.
//   4. Permissions are checked with the same matrix the UI uses (src/utils/permissions.js).

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { store } from "./db.js";
import { hashPassword, verifyPassword, signToken, verifyToken, loginAllowed, recordFailure, recordSuccess } from "./auth.js";
import { ingest, checkConnectivity, durationProgress, resetLive } from "./engine.js";
import {
  restoreDeviceLink, deviceLinkState, listPorts, connectSerialPort, disconnectSerialPort,
  setMqtt, setIngest, deviceLog,
} from "./device-link.js";
import { can, PERMISSIONS, listPermissions } from "../src/utils/permissions.js";

const HERE = path.dirname(fileURLToPath(import.meta.url));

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

function publicUser(u) {
  const { password: _pw, ...safe } = u;
  return safe;
}

function bearer(req) {
  const h = req.headers.authorization || "";
  return h.startsWith("Bearer ") ? h.slice(7) : null;
}

// Largest existing AL-#### plus one, so ids never collide even after deletions.
function nextAlarmId(alarms) {
  const max = alarms.reduce((m, a) => {
    const n = Number(String(a.id).replace(/^AL-/, ""));
    return Number.isFinite(n) && n > m ? n : m;
  }, 1000);
  return `AL-${max + 1}`;
}

function nextEquipmentId(list) {
  const max = list.reduce((m, e) => {
    const n = Number(String(e.id).replace(/^EQ-/, ""));
    return Number.isFinite(n) && n > m ? n : m;
  }, 0);
  return `EQ-${String(max + 1).padStart(3, "0")}`;
}

const SIM_KEYS = ["temperature", "vibration_rms", "discharge_pressure", "motor_current"];

export default function jsonApiPlugin() {
  return {
    name: "json-api-plugin",
    configureServer(server) {
      // R-06 timer: once a second, check whether the pump has gone silent. Runs on the server,
      // so a stale pump is reported even when no browser is open.
      const timer = setInterval(() => {
        try { store.update((db) => checkConnectivity(db, Date.now())); } catch { /* keep the timer alive */ }
      }, 1000);
      timer.unref?.();
      server.httpServer?.on?.("close", () => clearInterval(timer));

      // Re-open the COM port and MQTT link the operator configured last time (both off by default).
      restoreDeviceLink().catch((err) => console.warn(`[device-link] restore failed: ${err.message}`));

      server.middlewares.use("/api", async (req, res) => {
        const url = new URL(req.url, "http://localhost");
        const segments = url.pathname.split("/").filter(Boolean);

        try {
          // ---- Login (public) -------------------------------------------------------
          if (req.method === "POST" && segments[0] === "login") {
            const body = await readBody(req);
            const technicianId = String(body.technicianId || "");
            const password = String(body.password || "");
            if (!loginAllowed(technicianId)) {
              return send(res, 429, { error: "Too many failed attempts. Wait 30 seconds and try again." });
            }
            const user = store.read().users.find(
              (u) => u.technicianId.toLowerCase() === technicianId.toLowerCase(),
            );
            if (!user || !verifyPassword(password, user.password)) {
              recordFailure(technicianId);
              return send(res, 401, { error: "Invalid Technician ID or password." });
            }
            recordSuccess(technicianId);
            const token = signToken({ technicianId: user.technicianId, role: user.role });
            return send(res, 200, { token, user: publicUser(user) });
          }

          // Everything below needs a valid session.
          const claims = verifyToken(bearer(req));
          if (!claims) return send(res, 401, { error: "Sign in required." });
          const role = claims.role;
          const me = claims.technicianId;

          // ---- Current user -----------------------------------------------------------
          if (req.method === "GET" && segments[0] === "me") {
            const user = store.read().users.find((u) => u.technicianId === me);
            if (!user) return send(res, 401, { error: "Account no longer exists." });
            return send(res, 200, { ...publicUser(user), permissions: listPermissions(user.role) });
          }

          // ---- Users (accounts) -------------------------------------------------------
          if (segments[0] === "users") {
            if (!can(role, PERMISSIONS.MANAGE_ACCOUNTS) && !(req.method === "GET" && !segments[1])) {
              return send(res, 403, { error: "Only Management can manage accounts." });
            }
            const technicianId = segments[1];

            if (req.method === "GET" && !technicianId) {
              return send(res, 200, store.read().users.map(publicUser));
            }

            if (req.method === "POST" && !technicianId) {
              const body = await readBody(req);
              if (!body.technicianId || !body.password) {
                return send(res, 400, { error: "Technician ID and password are required." });
              }
              const created = store.update((db) => {
                if (db.users.some((u) => u.technicianId.toLowerCase() === String(body.technicianId).toLowerCase())) {
                  return { conflict: true };
                }
                const record = { ...body, password: hashPassword(body.password) };
                db.users.push(record);
                return { record };
              });
              if (created.conflict) return send(res, 409, { error: "Technician ID already exists." });
              return send(res, 201, publicUser(created.record));
            }

            if (req.method === "PATCH" && technicianId) {
              const patch = await readBody(req);
              if (!patch.password) delete patch.password; else patch.password = hashPassword(patch.password);
              const result = store.update((db) => {
                const index = db.users.findIndex((u) => u.technicianId === technicianId);
                if (index === -1) return { missing: true };
                db.users[index] = { ...db.users[index], ...patch };
                return { user: db.users[index] };
              });
              if (result.missing) return send(res, 404, { error: "Not found" });
              return send(res, 200, publicUser(result.user));
            }

            if (req.method === "DELETE" && technicianId) {
              if (technicianId === me) return send(res, 400, { error: "You cannot delete your own account." });
              const result = store.update((db) => {
                if (db.users.length <= 1) return { error: "Cannot delete the last remaining user." };
                const index = db.users.findIndex((u) => u.technicianId === technicianId);
                if (index === -1) return { missing: true };
                db.users.splice(index, 1);
                return { ok: true };
              });
              if (result.missing) return send(res, 404, { error: "Not found" });
              if (result.error) return send(res, 400, { error: result.error });
              return send(res, 200, { ok: true });
            }
          }

          // ---- Settings ---------------------------------------------------------------
          if (segments[0] === "settings") {
            if (req.method === "GET") return send(res, 200, store.read().settings);
            if (req.method === "PATCH") {
              if (!can(role, PERMISSIONS.MANAGE_ACCOUNTS)) {
                return send(res, 403, { error: "Only Management can change company settings." });
              }
              const patch = await readBody(req);
              const updated = store.update((db) => {
                db.settings = { ...db.settings, ...patch };
                return db.settings;
              });
              return send(res, 200, updated);
            }
          }

          // ---- Functional Test (simulation) -------------------------------------------
          if (segments[0] === "functional-test") {
            if (!can(role, PERMISSIONS.FUNCTIONAL_TEST)) {
              return send(res, 403, { error: "Functional Test is limited to Management and Engineer accounts." });
            }

            if (req.method === "GET" && segments[1] === "state") {
              return send(res, 200, { durations: durationProgress("P-101") });
            }

            if (req.method === "POST" && segments[1] === "step") {
              const body = await readBody(req);
              const { key, value } = body;
              if (!SIM_KEYS.includes(key)) return send(res, 400, { error: `unknown key "${key}"` });
              const next = Number(value);
              if (!Number.isFinite(next)) return send(res, 400, { error: "value must be a number" });

              // Every reading goes through the engine: durations, duplicate checks and alarms.
              const result = store.update((db) => ingest(db, { key, value: next, timestampMs: Date.now() }, new Date().toISOString()));
              if (result.error) return send(res, 404, { error: result.error });
              return send(res, 200, { key, value: next, status: result.status, activeRules: result.activeRules, alarmsCreated: result.alarmsCreated });
            }

            if (req.method === "POST" && segments[1] === "reset") {
              const seed = JSON.parse(fs.readFileSync(path.join(HERE, "db.seed.json"), "utf-8"));
              store.update((db) => {
                Object.keys(db).forEach((k) => delete db[k]);
                Object.assign(db, seed);
              });
              // The engine remembers live state (active rules, duration counters). A reset must
              // clear it too, or a rule that was active before the reset would never alarm again.
              resetLive();
              return send(res, 200, { ok: true });
            }
            return send(res, 404, { error: "Unknown functional-test route" });
          }

          // ---- Device Link (COM port and MQTT; Engineer and Management) -----------------
          if (segments[0] === "device-link") {
            if (!can(role, PERMISSIONS.DEVICE_LINK)) {
              return send(res, 403, { error: "Device Link is limited to Engineer and Management accounts." });
            }
            if (req.method === "GET" && segments[1] === "state") return send(res, 200, deviceLinkState());
            if (req.method === "GET" && segments[1] === "ports") return send(res, 200, await listPorts());
            if (req.method === "GET" && segments[1] === "log") return send(res, 200, deviceLog(url.searchParams.get("channel")));

            if (req.method === "POST" && segments[1] === "serial" && segments[2] === "connect") {
              const body = await readBody(req);
              const out = await connectSerialPort(body.path, body.baudRate);
              return send(res, out.error ? 400 : 200, out);
            }
            if (req.method === "POST" && segments[1] === "serial" && segments[2] === "disconnect") {
              return send(res, 200, await disconnectSerialPort());
            }
            if (req.method === "PATCH" && segments[1] === "mqtt") {
              const body = await readBody(req);
              const out = await setMqtt({ enabled: body.enabled, url: body.url });
              return send(res, out.error ? 400 : 200, out);
            }
            if (req.method === "PATCH" && segments[1] === "ingest") {
              const body = await readBody(req);
              return send(res, 200, setIngest(body.enabled));
            }
            return send(res, 404, { error: "Unknown device-link route" });
          }

          // ---- Equipment and alarms (collections) --------------------------------------
          if (segments[0] === "equipment" || segments[0] === "alarms") {
            const collectionName = segments[0];
            const id = segments[1];
            const isEquipment = collectionName === "equipment";

            if (req.method === "GET" && !id) {
              return send(res, 200, store.read()[collectionName]);
            }

            // Writes: equipment needs MANAGE_EQUIPMENT; alarms need MANAGE_ALARMS for create or
            // delete, and ACKNOWLEDGE_ALARM for changing acknowledgement.
            if (isEquipment && !can(role, PERMISSIONS.MANAGE_EQUIPMENT)) {
              return send(res, 403, { error: "Only Engineers can change equipment." });
            }

            if (req.method === "POST" && !id) {
              const body = await readBody(req);
              if (!isEquipment && !can(role, PERMISSIONS.MANAGE_ALARMS)) {
                return send(res, 403, { error: "Only Engineers can create alarms by hand." });
              }
              const record = store.update((db) => {
                const collection = db[collectionName];
                const rec = {
                  ...body,
                  id: body.id || (isEquipment ? nextEquipmentId(collection) : nextAlarmId(collection)),
                };
                if (!isEquipment) {
                  // Created alarms are always unacknowledged, and the server sets its time.
                  rec.acknowledged = false;
                  rec.ackBy = null;
                  rec.ackTimestamp = null;
                }
                collection.push(rec);
                return rec;
              });
              return send(res, 201, record);
            }

            if (req.method === "PATCH" && id) {
              const patch = await readBody(req);
              const changingAck = !isEquipment && Object.prototype.hasOwnProperty.call(patch, "acknowledged");
              if (changingAck) {
                if (!can(role, PERMISSIONS.ACKNOWLEDGE_ALARM)) {
                  return send(res, 403, { error: "Only Operators and Engineers can acknowledge alarms." });
                }
                // The acknowledger is the signed-in user, never a value sent by the client.
                // Acknowledgement is one-way.
                if (patch.acknowledged !== true) {
                  return send(res, 400, { error: "Acknowledgement cannot be reverted." });
                }
                delete patch.ackBy;
                delete patch.ackTimestamp;
              } else if (!isEquipment && !can(role, PERMISSIONS.MANAGE_ALARMS)) {
                return send(res, 403, { error: "Only Engineers can edit alarms." });
              }
              const result = store.update((db) => {
                const collection = db[collectionName];
                const index = collection.findIndex((item) => item.id === id);
                if (index === -1) return { missing: true };
                const current = collection[index];
                if (changingAck) {
                  if (current.acknowledged === true) return { current, unchanged: true };
                  collection[index] = {
                    ...current,
                    ...patch,
                    acknowledged: true,
                    ackBy: me,
                    ackTimestamp: new Date().toISOString(),
                  };
                } else {
                  collection[index] = { ...current, ...patch };
                }
                return { record: collection[index] };
              });
              if (result.missing) return send(res, 404, { error: "Not found" });
              return send(res, 200, result.record ?? result.current);
            }

            if (req.method === "DELETE" && id) {
              if (!isEquipment && !can(role, PERMISSIONS.MANAGE_ALARMS)) {
                return send(res, 403, { error: "Only Engineers can delete alarms." });
              }
              const result = store.update((db) => {
                const collection = db[collectionName];
                const index = collection.findIndex((item) => item.id === id);
                if (index === -1) return { missing: true };
                const [removed] = collection.splice(index, 1);
                return { removed };
              });
              if (result.missing) return send(res, 404, { error: "Not found" });
              return send(res, 200, result.removed);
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

