// One-step advance toward a target, used by the Functional Test page.
// Pure: returns the next value; never writes data. Moves by a fixed step and
// lands exactly on the target instead of overshooting.

/** Value after one tick of `stepPerTick` toward `target`. */
export function stepToward(current, target, stepPerTick) {
  if (!Number.isFinite(current) || !Number.isFinite(target) || !Number.isFinite(stepPerTick)) {
    return current;
  }
  // A non-positive step cannot move the value, so it holds still.
  if (stepPerTick <= 0) return current;
  if (current === target) return current;
  const delta = target - current;
  if (Math.abs(delta) <= stepPerTick) return target;
  return current + Math.sign(delta) * stepPerTick;
}

/** True once the value has reached the target (within float noise). */
export function reached(current, target) {
  return Math.abs(current - target) < 1e-9;
}

/** Rounds to the display precision of the parameter (1 decimal for temperature, 2 for the rest). */
export function round(value, decimals) {
  const f = 10 ** decimals;
  return Math.round(value * f) / f;
}
