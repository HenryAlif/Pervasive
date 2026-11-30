import { test } from "node:test";
import assert from "node:assert/strict";
import { hashPassword, verifyPassword, signToken, verifyToken, loginAllowed, recordFailure, recordSuccess, MAX_FAILED_LOGINS, LOCK_MS, SESSION_HOURS } from "./auth.js";
import { can, ROLES, PERMISSIONS, listPermissions } from "../src/utils/permissions.js";

const SECRET = "test-secret-not-the-real-one";

test("password hash verifies the right password and rejects others", () => {
  const h = hashPassword("1234");
  assert.match(h, /^scrypt\$16384\$8\$1\$[0-9a-f]+\$[0-9a-f]+$/);
  assert.equal(verifyPassword("1234", h), true);
  assert.equal(verifyPassword("12345", h), false);
  assert.equal(verifyPassword("", h), false);
});

test("the same password hashes differently each time (random salt)", () => {
  assert.notEqual(hashPassword("1234"), hashPassword("1234"));
});

test("a malformed or foreign stored value never verifies", () => {
  assert.equal(verifyPassword("1234", "1234"), false);
  assert.equal(verifyPassword("1234", undefined), false);
  assert.equal(verifyPassword("1234", "sha1$x$y"), false);
});

test("a signed token round-trips its claims", () => {
  const now = 1_000_000;
  const t = signToken({ technicianId: "engineer", role: ROLES.ENGINEER }, now, SECRET);
  const c = verifyToken(t, now + 1000, SECRET);
  assert.equal(c.technicianId, "engineer");
  assert.equal(c.role, ROLES.ENGINEER);
});

test("a token signed with another secret is rejected", () => {
  const t = signToken({ technicianId: "x", role: ROLES.MANAGEMENT }, 1, "other");
  assert.equal(verifyToken(t, 2, SECRET), null);
});

test("editing the payload breaks the signature (role cannot be upgraded)", () => {
  const t = signToken({ technicianId: "operator", role: ROLES.OPERATOR }, 1, SECRET);
  const [, sig] = t.split(".");
  const forged = Buffer.from(JSON.stringify({ technicianId: "operator", role: ROLES.MANAGEMENT, exp: Date.now() + 1e9 })).toString("base64url");
  assert.equal(verifyToken(`${forged}.${sig}`, 2, SECRET), null);
});

test("tokens expire after the session window", () => {
  const now = 1_000_000;
  const t = signToken({ technicianId: "manager", role: ROLES.MANAGEMENT }, now, SECRET);
  assert.ok(verifyToken(t, now + SESSION_HOURS * 3600_000 - 1, SECRET));
  assert.equal(verifyToken(t, now + SESSION_HOURS * 3600_000 + 1, SECRET), null);
});

test("garbage tokens return null without throwing", () => {
  for (const bad of [undefined, "", "abc", "a.b", "....", 42]) {
    assert.equal(verifyToken(bad, 1, SECRET), null);
  }
});

test("five failures lock the account for 30 seconds", () => {
  const id = `lock-${Math.random()}`;
  const t0 = 1_000_000;
  for (let i = 0; i < MAX_FAILED_LOGINS; i++) recordFailure(id, t0);
  assert.equal(loginAllowed(id, t0 + 1), false);
  assert.equal(loginAllowed(id, t0 + LOCK_MS - 1), false);
  assert.equal(loginAllowed(id, t0 + LOCK_MS), true);
  recordSuccess(id);
});

test("a success clears the failure count", () => {
  const id = `clear-${Math.random()}`;
  recordFailure(id, 1); recordFailure(id, 1); recordFailure(id, 1); recordFailure(id, 1);
  recordSuccess(id);
  recordFailure(id, 1);
  assert.equal(loginAllowed(id, 2), true, "one failure after a success does not lock");
});

test("permission matrix: Operator acknowledges, cannot configure or manage accounts", () => {
  assert.equal(can(ROLES.OPERATOR, PERMISSIONS.ACKNOWLEDGE_ALARM), true);
  assert.equal(can(ROLES.OPERATOR, PERMISSIONS.MANAGE_EQUIPMENT), false);
  assert.equal(can(ROLES.OPERATOR, PERMISSIONS.FUNCTIONAL_TEST), false);
  assert.equal(can(ROLES.OPERATOR, PERMISSIONS.MANAGE_ACCOUNTS), false);
});

test("permission matrix: Engineer configures, Management manages accounts, neither overlaps wrongly", () => {
  assert.equal(can(ROLES.ENGINEER, PERMISSIONS.MANAGE_EQUIPMENT), true);
  assert.equal(can(ROLES.ENGINEER, PERMISSIONS.MANAGE_ACCOUNTS), false);
  assert.equal(can(ROLES.MANAGEMENT, PERMISSIONS.MANAGE_ACCOUNTS), true);
  assert.equal(can(ROLES.MANAGEMENT, PERMISSIONS.ACKNOWLEDGE_ALARM), false, "Management views, it does not acknowledge");
  assert.equal(can(ROLES.MANAGEMENT, PERMISSIONS.MANAGE_EQUIPMENT), false);
});

test("Functional Test and Device Link are Engineer and Management only", () => {
  for (const p of [PERMISSIONS.FUNCTIONAL_TEST, PERMISSIONS.DEVICE_LINK]) {
    assert.equal(can(ROLES.ENGINEER, p), true);
    assert.equal(can(ROLES.MANAGEMENT, p), true);
    assert.equal(can(ROLES.OPERATOR, p), false);
  }
});

test("an unknown role has no permissions at all", () => {
  assert.equal(can("Hacker", PERMISSIONS.VIEW_MONITORING), false);
  assert.deepEqual(listPermissions("Hacker"), []);
});
