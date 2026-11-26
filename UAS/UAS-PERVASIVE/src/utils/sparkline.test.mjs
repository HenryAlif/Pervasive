import { test } from "node:test";
import assert from "node:assert/strict";
import { toPoints, buildSmoothPath, downsample, VIEW_HEIGHT, VIEW_WIDTH } from "./sparkline.js";

const inBounds = (pts) =>
  pts.every((p) => p.y >= 0 && p.y <= VIEW_HEIGHT && p.x >= 0 && p.x <= VIEW_WIDTH);

test("rising values produce a curve inside the viewBox", () => {
  const r = toPoints([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  assert.equal(r.flat, false);
  assert.equal(r.points.length, 12);
  assert.ok(r.points[0].y > r.points[11].y, "higher value is drawn higher (smaller y)");
  assert.ok(inBounds(r.points));
});

test("falling values are drawn downward", () => {
  const f = toPoints([12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1]);
  assert.ok(f.points[0].y < f.points[11].y);
  assert.ok(inBounds(f.points));
});

test("flat, empty, undefined and single-point input report flat", () => {
  assert.equal(toPoints([5, 5, 5, 5]).flat, true);
  assert.equal(toPoints([]).flat, true);
  assert.equal(toPoints(undefined).flat, true);
  assert.equal(toPoints([7]).flat, true);
});

test("NaN values are dropped before drawing", () => {
  assert.equal(toPoints([1, NaN, 2, 3]).points.length, 3);
});

test("long series are downsampled to 12 points inside bounds", () => {
  const big = Array.from({ length: 1000 }, (_, i) => Math.sin(i / 20) * 10 + 50);
  const b = toPoints(big);
  assert.equal(b.points.length, 12);
  assert.ok(inBounds(b.points));
});

test("downsample averages each bucket", () => {
  assert.deepEqual(downsample([1, 1, 1, 1], 2), [1, 1]);
  assert.deepEqual(downsample([1, 3, 5, 7], 2), [2, 6]);
});

test("smooth path uses cubic segments and never contains NaN", () => {
  const { points } = toPoints([1, 2, 3, 4, 3, 2]);
  const d = buildSmoothPath(points);
  assert.ok(d.startsWith("M") && d.includes("C"));
  assert.doesNotMatch(d, /NaN|undefined|Infinity/);
  assert.equal(buildSmoothPath([]), "");
});
