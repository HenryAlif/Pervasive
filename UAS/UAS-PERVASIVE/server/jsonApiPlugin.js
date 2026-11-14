import fs from "node:fs";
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
