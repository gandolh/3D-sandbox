import { PhysicsWorld, WALKER } from "@solstice/physics";
import { SceneDocument } from "@solstice/schema";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { MAX_DELTA_SECONDS, type Vec3, WALK_FAST_FACTOR, WALK_SPEED } from "../src/engine/cameraKeys.js";
import { Walking } from "../src/engine/walking.js";
import { DEFAULT_SCENE_ID, sceneById } from "../src/scenes.js";

const entry = sceneById(DEFAULT_SCENE_ID);
if (entry === undefined) throw new Error("The default scene is missing");
const doc = SceneDocument.parse(entry.json);
const NORTH = 0;
const DT = 1 / 60;
const OUTSIDE: Vec3 = { x: -10, y: 6, z: -10 };

let world: PhysicsWorld;
beforeAll(async () => {
  world = await PhysicsWorld.create(doc);
});
afterAll(() => world.dispose());

const standing = (eye: Vec3 | null): Vec3 => {
  if (eye === null) throw new Error("No walker to step");
  return eye;
};

const run = (walking: Walking, codes: string[], seconds: number, yaw = NORTH): Vec3 => {
  const keys = new Set(codes);
  let eye: Vec3 | null = null;
  for (let t = 0; t < seconds; t += DT) eye = walking.step(keys, yaw, DT);
  return standing(eye);
};

const settled = (): Walking => {
  const walking = new Walking();
  expect(walking.start(world, OUTSIDE)).toBeNull();
  run(walking, [], 0.2);
  return walking;
};

describe("Walking", () => {
  it("stands on the ground below the camera with the eye at 1.62 m", () => {
    const walking = settled();
    const eye = run(walking, [], DT);
    expect(eye.x).toBeCloseTo(OUTSIDE.x, 3);
    expect(eye.z).toBeCloseTo(OUTSIDE.z, 3);
    expect(eye.y).toBeCloseTo(WALKER.eye, 1);
    walking.stop();
  });

  it("refuses above nothing and inside a wall, and stays off", () => {
    const walking = new Walking();
    expect(walking.start(world, { x: 400, y: 5, z: 400 })).toBe("nothing below");
    expect(walking.start(world, { x: 0, y: 1.5, z: -20 })).toBe("inside");
    expect(walking.on).toBe(false);
  });

  it("walks at 2 m/s on W and 4 m/s with Shift", () => {
    const walking = settled();
    const before = run(walking, [], DT);
    const after = run(walking, ["KeyW"], 1);
    expect(before.z - after.z).toBeCloseTo(WALK_SPEED, 1);
    const fast = run(walking, ["KeyW", "ShiftLeft"], 1);
    expect(after.z - fast.z).toBeCloseTo(WALK_SPEED * WALK_FAST_FACTOR, 1);
    walking.stop();
  });

  it("does nothing on E or Q, and Space jumps rather than flies", () => {
    const walking = settled();
    const before = run(walking, [], DT);
    const after = run(walking, ["KeyE", "KeyQ"], 0.5);
    expect(after.y).toBeCloseTo(before.y, 5);
    let apex = 0;
    const keys = new Set(["Space"]);
    for (let t = 0; t < 1.5; t += DT) apex = Math.max(apex, standing(walking.step(keys, NORTH, DT)).y);
    expect(apex - before.y).toBeGreaterThan(0.9);
    expect(apex - before.y).toBeLessThan(1.1);
    walking.stop();
  });

  it("crouches while Ctrl is held, with the eye at 1.0 m", () => {
    const walking = settled();
    const low = run(walking, ["ControlLeft"], 0.1);
    expect(low.y).toBeCloseTo(WALKER.crouchEye, 1);
    const up = run(walking, [], 0.1);
    expect(up.y).toBeCloseTo(WALKER.eye, 1);
    walking.stop();
  });

  it("takes the wheel's and the pan's moves along the ground, not up", () => {
    const walking = settled();
    const before = run(walking, [], DT);
    walking.nudge({ x: 0.5, y: 3, z: 0 });
    const after = run(walking, [], DT);
    expect(after.x - before.x).toBeCloseTo(0.5, 2);
    expect(after.y).toBeCloseTo(before.y, 2);
    walking.stop();
  });

  it("caps a long frame, as flying does", () => {
    const walking = settled();
    const before = run(walking, [], DT);
    const after = standing(walking.step(new Set(["KeyW"]), NORTH, 5));
    expect(before.z - after.z).toBeCloseTo(WALK_SPEED * MAX_DELTA_SECONDS, 3);
    walking.stop();
  });

  it("is rebuilt in a new world at its last place, crouched if it was", async () => {
    const walking = settled();
    run(walking, ["KeyW"], 0.5);
    const before = run(walking, ["ControlLeft"], 0.1);
    const next = await PhysicsWorld.create(doc);
    walking.rebuild(next);
    const after = run(walking, ["ControlLeft"], DT);
    expect(after.x).toBeCloseTo(before.x, 2);
    expect(after.z).toBeCloseTo(before.z, 2);
    expect(after.y).toBeCloseTo(WALKER.crouchEye, 1);
    walking.stop();
    next.dispose();
  });

  it("holds still while its world is gone, until it is rebuilt", async () => {
    const own = await PhysicsWorld.create(doc);
    const walking = new Walking();
    walking.start(own, OUTSIDE);
    run(walking, [], 0.2);
    own.dispose();
    expect(walking.step(new Set(["KeyW"]), NORTH, DT)).toBeNull();
    expect(walking.on).toBe(true);
    walking.rebuild(world);
    expect(walking.step(new Set(["KeyW"]), NORTH, DT)).not.toBeNull();
    walking.stop();
    expect(walking.on).toBe(false);
  });
});
