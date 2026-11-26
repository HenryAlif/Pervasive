import { test } from "node:test";
import assert from "node:assert/strict";
import { selectDashboardAlarms, selectMachineAlarms, isSameLocalDay, formatClock } from "./alarms.js";

// Fixed clock: 25 Nov 2026, 12:00 local time. Never read the system date.
const now = new Date(2026, 10, 25, 12, 0, 0);
const at = (y, mo, d, h, mi) => new Date(y, mo, d, h, mi).toISOString();
const alarm = (id, ts, extra = {}) => ({ id, timestamp: ts, machineId: "M", parameter: "P", severity: "Warning", value: "1", acknowledged: false, ...extra });

test("same local day boundaries", () => {
  assert.equal(isSameLocalDay(at(2026, 10, 25, 0, 1), now), true);
  assert.equal(isSameLocalDay(at(2026, 10, 25, 23, 59), now), true);
  assert.equal(isSameLocalDay(at(2026, 10, 24, 23, 59), now), false);
  assert.equal(isSameLocalDay(at(2026, 10, 26, 0, 1), now), false);
  assert.equal(isSameLocalDay("not-a-date", now), false);
});

test("dashboard shows only today's unresolved alarms, newest first", () => {
  const list = [
    alarm("old", at(2026, 10, 24, 14, 10)),
    alarm("todayOpen", at(2026, 10, 25, 8, 24)),
    alarm("todayAck", at(2026, 10, 25, 9, 0), { acknowledged: true }),
    alarm("newest", at(2026, 10, 25, 11, 30)),
  ];
  const r = selectDashboardAlarms(list, now);
  assert.deepEqual(r.items.map((x) => x.id), ["newest", "todayOpen"]);
  assert.equal(r.hiddenCount, 0);
});

test("dashboard caps at 5 and reports the hidden remainder", () => {
  const many = Array.from({ length: 8 }, (_, i) => alarm("m" + i, at(2026, 10, 25, i, 0)));
  const r = selectDashboardAlarms(many, now);
  assert.equal(r.items.length, 5);
  assert.equal(r.hiddenCount, 3);
  assert.equal(r.items[0].id, "m7");
});

test("dashboard does not mutate its input and handles empty input", () => {
  const list = [alarm("a", at(2026, 10, 25, 1, 0)), alarm("b", at(2026, 10, 25, 2, 0))];
  const before = list.map((x) => x.id).join();
  selectDashboardAlarms(list, now);
  assert.equal(list.map((x) => x.id).join(), before);
  assert.deepEqual(selectDashboardAlarms([], now), { items: [], hiddenCount: 0 });
  assert.equal(selectDashboardAlarms(undefined, now).items.length, 0);
});

test("machine history: 3 newest by timestamp, not array order, acknowledged kept", () => {
  const list = [
    alarm("a1", "2026-11-22T16:30:00+07:00", { machineId: "M-301", acknowledged: true }),
    alarm("a2", "2026-11-25T08:24:00+07:00", { machineId: "M-301" }),
    alarm("x1", "2026-11-26T00:00:00Z", { machineId: "G-01" }),
    alarm("a3", "2026-11-24T14:10:00Z", { machineId: "M-301", acknowledged: true }),
    alarm("a4", "not-a-date", { machineId: "M-301" }),
    alarm("a5", "2026-11-23T02:14:00+07:00", { machineId: "M-301" }),
  ];
  const r = selectMachineAlarms(list, "M-301");
  assert.deepEqual(r.map((x) => x.id), ["a2", "a3", "a5"]);
  assert.ok(r.some((x) => x.acknowledged));
  assert.equal(selectMachineAlarms(list, "M-301", 10).at(-1).id, "a4", "invalid timestamp sorts last");
  assert.deepEqual(selectMachineAlarms(list, "NOPE"), []);
  assert.deepEqual(selectMachineAlarms(undefined, "M-301"), []);
});

test("formatClock gives HH:MM or a dash for invalid input", () => {
  assert.equal(formatClock(at(2026, 10, 25, 8, 24)), "08:24");
  assert.equal(formatClock("bad"), "—");
});
