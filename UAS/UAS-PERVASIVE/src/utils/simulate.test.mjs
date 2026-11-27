import { test } from "node:test";
import assert from "node:assert/strict";
import { stepToward, reached, round } from "./simulate.js";

test("moves up by exactly one step per tick", () => {
  assert.equal(stepToward(42.5, 72, 0.5), 43);
  assert.equal(stepToward(43, 72, 0.5), 43.5);
});

test("moves down toward a lower target", () => {
  assert.equal(stepToward(80, 60, 5), 75);
});

test("lands exactly on the target, never overshoots", () => {
  assert.equal(stepToward(71.8, 72, 0.5), 72);
  assert.equal(stepToward(72, 72, 0.5), 72);
});

test("a step of zero or less holds the value", () => {
  assert.equal(stepToward(42.5, 72, 0), 42.5);
  assert.equal(stepToward(42.5, 72, -1), 42.5);
});

test("reaching the target is detected even with float noise", () => {
  let v = 42.5;
  for (let i = 0; i < 100; i++) v = stepToward(v, 72, 0.3);
  assert.equal(reached(v, 72), true);
});

test("invalid numbers leave the value unchanged", () => {
  assert.equal(stepToward(NaN, 72, 0.5), NaN);
});

test("counting from start to target takes the expected number of ticks", () => {
  let v = 42.5, ticks = 0;
  while (!reached(v, 72) && ticks < 1000) { v = stepToward(v, 72, 0.5); ticks++; }
  assert.equal(ticks, 59);
  assert.equal(v, 72);
});

test("rounding matches the display precision", () => {
  assert.equal(round(43.56, 1), 43.6);
  assert.equal(round(1.4549, 2), 1.45);
});
