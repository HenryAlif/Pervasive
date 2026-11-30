// Password hashing and signed session tokens. Uses only Node's built-in crypto.
//
// Password format:  scrypt$<N>$<r>$<p>$<saltHex>$<hashHex>
// Token format:     <base64url(payload JSON)>.<base64url(HMAC-SHA256)>
// The payload carries technicianId, role and expiry; the server verifies the signature
// on every request, so the client cannot change its role by editing a header.

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const SESSION_HOURS = 8;
export const MAX_FAILED_LOGINS = 5;
export const LOCK_MS = 30_000;

const SCRYPT = { N: 16384, r: 8, p: 1, keylen: 64 };

export function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(String(password), salt, SCRYPT.keylen, { N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p });
  return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt.toString("hex")}$${hash.toString("hex")}`;
}

export function verifyPassword(password, stored) {
  if (typeof stored !== "string" || !stored.startsWith("scrypt$")) return false;
  const [, N, r, p, saltHex, hashHex] = stored.split("$");
  const expected = Buffer.from(hashHex, "hex");
  const actual = crypto.scryptSync(String(password), Buffer.from(saltHex, "hex"), expected.length, {
    N: Number(N), r: Number(r), p: Number(p),
  });
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}

// The signing secret lives in server/.session-secret (git-ignored), created on first use.
const SECRET_PATH = path.join(HERE, ".session-secret");
let cachedSecret = null;
export function sessionSecret() {
  if (cachedSecret) return cachedSecret;
  if (!fs.existsSync(SECRET_PATH)) {
    fs.writeFileSync(SECRET_PATH, crypto.randomBytes(32).toString("hex"), { mode: 0o600 });
  }
  cachedSecret = fs.readFileSync(SECRET_PATH, "utf-8").trim();
  return cachedSecret;
}

const b64u = (buf) => Buffer.from(buf).toString("base64url");

export function signToken(claims, now = Date.now(), secret = sessionSecret()) {
  const payload = { ...claims, exp: now + SESSION_HOURS * 3600_000 };
  const body = b64u(JSON.stringify(payload));
  const sig = b64u(crypto.createHmac("sha256", secret).update(body).digest());
  return `${body}.${sig}`;
}

// Returns the claims, or null for a bad signature, malformed token, or expired session.
export function verifyToken(token, now = Date.now(), secret = sessionSecret()) {
  if (typeof token !== "string" || !token.includes(".")) return null;
  const [body, sig] = token.split(".");
  const expected = b64u(crypto.createHmac("sha256", secret).update(body).digest());
  const a = Buffer.from(sig), b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  let payload;
  try { payload = JSON.parse(Buffer.from(body, "base64url").toString("utf-8")); } catch { return null; }
  if (!payload || typeof payload.exp !== "number" || payload.exp < now) return null;
  return payload;
}

// Per-account lockout after repeated failures. In memory is enough for a single local server.
const failures = new Map();
export function loginAllowed(technicianId, now = Date.now()) {
  const f = failures.get(technicianId);
  return !f || !f.lockedUntil || f.lockedUntil <= now;
}
export function recordFailure(technicianId, now = Date.now()) {
  const f = failures.get(technicianId) ?? { count: 0, lockedUntil: 0 };
  f.count += 1;
  if (f.count >= MAX_FAILED_LOGINS) { f.count = 0; f.lockedUntil = now + LOCK_MS; }
  failures.set(technicianId, f);
}
export function recordSuccess(technicianId) {
  failures.delete(technicianId);
}
