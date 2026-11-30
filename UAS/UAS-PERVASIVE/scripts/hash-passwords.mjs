// Converts plain-text passwords in the data files to scrypt hashes. Safe to run twice:
// values that are already hashed are left as they are.
// Usage: node scripts/hash-passwords.mjs [path ...]   (defaults to both data files)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { hashPassword } from "../server/auth.js";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const targets = process.argv.length > 2
  ? process.argv.slice(2)
  : [path.join(HERE, "..", "server", "db.seed.json"), path.join(HERE, "..", "server", "db.json")];

for (const file of targets) {
  const db = JSON.parse(fs.readFileSync(file, "utf8"));
  let hashed = 0;
  for (const u of db.users ?? []) {
    if (typeof u.password === "string" && !u.password.startsWith("scrypt$")) {
      u.password = hashPassword(u.password);
      hashed += 1;
    }
  }
  fs.writeFileSync(file, JSON.stringify(db, null, 2) + "\n");
  console.log(`${path.basename(file)}: ${hashed} password(s) hashed`);
}
