import { describe, expect, it } from "vitest";
import { flyDelta, MAX_DELTA_SECONDS, SPEED_PER_DISTANCE, startsFly } from "../src/engine/cameraKeys.js";

// Looking north (-Z), level. Right is +X.
const north = { forward: { x: 0, y: 0, z: -1 }, up: { x: 0, y: 1, z: 0 } };
const keys = (...codes: string[]) => new Set(codes);
const at = (set: Set<string>, view = north, distance = 10, dt = 0.1) => flyDelta(set, view, distance, dt);
const STEP = SPEED_PER_DISTANCE * 10 * 0.1;

describe("flyDelta", () => {
  it("moves nowhere with no key held", () => {
    expect(at(keys())).toEqual({ x: 0, y: 0, z: 0 });
  });

  it("W goes forward and S back", () => {
    expect(at(keys("KeyW")).z).toBeCloseTo(-STEP);
    expect(at(keys("KeyS")).z).toBeCloseTo(STEP);
  });

  it("A and D strafe", () => {
    expect(at(keys("KeyD")).x).toBeCloseTo(STEP);
    expect(at(keys("KeyA")).x).toBeCloseTo(-STEP);
  });

  it("E rises and Q sinks", () => {
    expect(at(keys("KeyE")).y).toBeCloseTo(STEP);
    expect(at(keys("KeyQ")).y).toBeCloseTo(-STEP);
  });

  it("strafes to the right of the heading when facing east", () => {
    const east = { forward: { x: 1, y: 0, z: 0 }, up: { x: 0, y: 1, z: 0 } };
    const d = at(keys("KeyD"), east);
    expect(d.z).toBeCloseTo(STEP);
    expect(d.x).toBeCloseTo(0);
  });

  it("flattens a downward view, so W does not dive", () => {
    const tilted = { forward: { x: 0, y: -0.7, z: -0.7 }, up: { x: 0, y: 0.7, z: -0.7 } };
    const d = at(keys("KeyW"), tilted);
    expect(d.y).toBe(0);
    expect(d.z).toBeCloseTo(-STEP);
  });

  it("uses the camera's up vector when looking straight down", () => {
    const down = { forward: { x: 0, y: -1, z: 0 }, up: { x: 1, y: 0, z: 0 } };
    expect(at(keys("KeyW"), down).x).toBeCloseTo(STEP);
  });

  it("Shift triples the move, either Shift key", () => {
    expect(at(keys("KeyW", "ShiftLeft")).z).toBeCloseTo(-3 * STEP);
    expect(at(keys("KeyW", "ShiftRight")).z).toBeCloseTo(-3 * STEP);
  });

  it("Shift alone moves nothing", () => {
    expect(at(keys("ShiftLeft"))).toEqual({ x: 0, y: 0, z: 0 });
  });

  it("opposite keys cancel", () => {
    expect(at(keys("KeyW", "KeyS"))).toEqual({ x: 0, y: 0, z: 0 });
    expect(at(keys("KeyA", "KeyD", "KeyQ", "KeyE"))).toEqual({ x: 0, y: 0, z: 0 });
  });

  it("two keys at once go no faster than one", () => {
    const d = at(keys("KeyW", "KeyD"));
    expect(d.x).toBeGreaterThan(0);
    expect(d.z).toBeLessThan(0);
    expect(Math.hypot(d.x, d.z)).toBeCloseTo(STEP);
    const up = at(keys("KeyW", "KeyE"));
    expect(Math.hypot(up.y, up.z)).toBeCloseTo(STEP);
  });

  it("scales with the distance to the target, with a floor", () => {
    expect(at(keys("KeyW"), north, 20).z).toBeCloseTo(-2 * STEP);
    expect(at(keys("KeyW"), north, 0.01).z).toBeCloseTo(-SPEED_PER_DISTANCE * 0.5 * 0.1);
  });

  it("scales with the frame's delta time and caps a long frame", () => {
    expect(at(keys("KeyW"), north, 10, 0.05).z).toBeCloseTo(-STEP / 2);
    expect(at(keys("KeyW"), north, 10, 5).z).toBeCloseTo(-SPEED_PER_DISTANCE * 10 * MAX_DELTA_SECONDS);
    expect(at(keys("KeyW"), north, 10, -1).z).toBeCloseTo(0);
  });
});

describe("startsFly", () => {
  const plain = { ctrlKey: false, altKey: false, metaKey: false };
  it("accepts a fly key and refuses others", () => {
    expect(startsFly({ code: "KeyW", ...plain })).toBe(true);
    expect(startsFly({ code: "KeyZ", ...plain })).toBe(false);
  });
  it("ignores Ctrl, Alt and Meta, so Ctrl+Z stays undo and Ctrl+W stays the browser's", () => {
    expect(startsFly({ code: "KeyW", ...plain, ctrlKey: true })).toBe(false);
    expect(startsFly({ code: "KeyD", ...plain, altKey: true })).toBe(false);
    expect(startsFly({ code: "KeyS", ...plain, metaKey: true })).toBe(false);
  });
});
