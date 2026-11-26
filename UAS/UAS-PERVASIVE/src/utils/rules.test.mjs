import { test } from "node:test";
import assert from "node:assert/strict";
import { LEVEL, classifyTemperature, classifyVibration, classifyDryRunning, classifyConnectivity, worstLevel } from "./rules.js";

test("R-01 temperature: boundaries are strict (> not >=)", () => {
  assert.equal(classifyTemperature(55.0).level, LEVEL.NORMAL, "exactly 55.0 is still normal");
  assert.equal(classifyTemperature(55.1).level, LEVEL.WARNING);
  assert.equal(classifyTemperature(70.0).level, LEVEL.WARNING, "exactly 70.0 is still warning");
  assert.equal(classifyTemperature(70.1).level, LEVEL.CRITICAL);
  assert.equal(classifyTemperature(70.1).rule, "R-01");
});

test("R-02 vibration: boundaries 2.8 and 4.5", () => {
  assert.equal(classifyVibration(2.8).level, LEVEL.NORMAL);
  assert.equal(classifyVibration(2.9).level, LEVEL.WARNING);
  assert.equal(classifyVibration(4.5).level, LEVEL.WARNING);
  assert.equal(classifyVibration(4.6).level, LEVEL.CRITICAL);
});

test("R-03 dry-running needs BOTH high current and low pressure", () => {
  assert.equal(classifyDryRunning(2.0, 0.2).level, LEVEL.CRITICAL);
  assert.equal(classifyDryRunning(0.8, 0.2).level, LEVEL.NORMAL, "current must be above 0.8");
  assert.equal(classifyDryRunning(2.0, 0.3).level, LEVEL.NORMAL, "pressure must be below 0.3");
});

test("R-04 connectivity: more than 10 s without data is STALE", () => {
  const now = 1_000_000;
  assert.equal(classifyConnectivity(now - 10_000, now).level, "ONLINE", "exactly 10 s is still online");
  assert.equal(classifyConnectivity(now - 10_001, now).level, "STALE");
  assert.equal(classifyConnectivity(now - 10_001, now).rule, "R-04");
});

test("missing or non-numeric readings are not classified", () => {
  assert.equal(classifyTemperature(NaN).level, null);
  assert.equal(classifyVibration(undefined).level, null);
  assert.equal(classifyDryRunning(NaN, 0.1).level, null);
});

test("worst level across several readings", () => {
  assert.equal(worstLevel([{ level: LEVEL.NORMAL }, { level: LEVEL.WARNING }]), LEVEL.WARNING);
  assert.equal(worstLevel([{ level: LEVEL.WARNING }, { level: LEVEL.CRITICAL }]), LEVEL.CRITICAL);
  assert.equal(worstLevel([{ level: null }, { level: LEVEL.NORMAL }]), LEVEL.NORMAL);
  assert.equal(worstLevel([]), LEVEL.NORMAL);
});
