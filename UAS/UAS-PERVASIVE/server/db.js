// Atomic, serialised access to server/db.json.
//
// Every write goes through `update`, which reads, changes and writes in one synchronous
// step. Node runs one JS turn at a time, so two requests can never interleave a read and
// a write. The file itself is replaced atomically (write to a temp file, then rename), so
// a crash mid-write never leaves a half-written db.json.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_PATH = path.join(HERE, "db.json");

export function createStore(dbPath = DEFAULT_PATH) {
  function read() {
    return JSON.parse(fs.readFileSync(dbPath, "utf-8"));
  }

  // On Windows the rename can fail with EPERM/EBUSY while another process has db.json open
  // (for example the dev server reading it). Retry briefly, and never leave the temp file behind.
  function writeAtomic(db) {
    const tmp = `${dbPath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(db, null, 2) + "\n");
    for (let attempt = 0; ; attempt += 1) {
      try {
        fs.renameSync(tmp, dbPath);
        return;
      } catch (err) {
        const retryable = err.code === "EPERM" || err.code === "EBUSY";
        if (!retryable || attempt >= 20) {
          try { fs.unlinkSync(tmp); } catch { /* already gone */ }
          throw err;
        }
        // Synchronous back-off without blocking the event loop for long.
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 10 * (attempt + 1));
      }
    }
  }

  // `fn(db)` mutates the object synchronously and returns a result. The write happens only
  // if `fn` returns without throwing, so a validation error leaves the file untouched.
  function update(fn) {
    const db = read();
    const result = fn(db);
    writeAtomic(db);
    return result;
  }

  return { read, update, path: dbPath };
}

export const store = createStore();
