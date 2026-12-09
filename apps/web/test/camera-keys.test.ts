import { describe, expect, it } from "vitest";
import {
  aboveGround,
  FAST_FACTOR,
  flyDelta,
  isDownKey,
  MAX_DELTA_SECONDS,
  MIN_EYE_HEIGHT,
  SPEED,
  startsFly,
  togglesWalk,
  WALK_FAST_FACTOR,
  WALK_SPEED,
  walkDelta,
  walkIntent,
} from "../src/engine/cameraKeys.js";

const NORTH = 0;
const EAST = -Math.PI / 2;
const keys = (...codes: string[]) => new Set(codes);
const at = (set: Set<string>, yaw = NORTH, dt = 0.1) => flyDelta(set, yaw, dt);
const STEP = SPEED * 0.1;

describe("flyDelta", () => {
  it("moves nowhere with no key held", () => {
    expect(at(keys())).toEqual({ x: 0, y: 0, z: 0 });
  });

  it("W goes forward and S back, facing north", () => {
    expect(at(keys("KeyW")).z).toBeCloseTo(-STEP);
    expect(at(keys("KeyS")).z).toBeCloseTo(STEP);
  });

  it("A and D strafe", () => {
    expect(at(keys("KeyD")).x).toBeCloseTo(STEP);
    expect(at(keys("KeyA")).x).toBeCloseTo(-STEP);
  });

  it("Space rises straight up", () => {
    const d = at(keys("Space"));
    expect(d.y).toBeCloseTo(STEP);
    expect(Math.hypot(d.x, d.z)).toBeCloseTo(0);
  });

  it("either Ctrl sinks", () => {
    expect(at(keys("ControlLeft")).y).toBeCloseTo(-STEP);
    expect(at(keys("ControlRight")).y).toBeCloseTo(-STEP);
  });

  it("E rises and Q sinks, as a second pair", () => {
    expect(at(keys("KeyE")).y).toBeCloseTo(STEP);
    expect(at(keys("KeyQ")).y).toBeCloseTo(-STEP);
  });

  it("two keys for the same way go no faster than one", () => {
    expect(at(keys("Space", "KeyE")).y).toBeCloseTo(STEP);
    expect(at(keys("ControlLeft", "ControlRight", "KeyQ")).y).toBeCloseTo(-STEP);
  });

  it("follows the heading: W goes east and D south when facing east", () => {
    expect(at(keys("KeyW"), EAST).x).toBeCloseTo(STEP);
    const d = at(keys("KeyD"), EAST);
    expect(d.z).toBeCloseTo(STEP);
    expect(d.x).toBeCloseTo(0);
  });

  it("stays on the ground plane whatever the pitch, since only the yaw goes in", () => {
    expect(at(keys("KeyW")).y).toBe(0);
  });

  it("Shift triples the move, either Shift key", () => {
    expect(at(keys("KeyW", "ShiftLeft")).z).toBeCloseTo(-FAST_FACTOR * STEP);
    expect(at(keys("Space", "ShiftRight")).y).toBeCloseTo(FAST_FACTOR * STEP);
    expect(at(keys("ControlLeft", "ShiftLeft")).y).toBeCloseTo(-FAST_FACTOR * STEP);
  });

  it("Shift alone moves nothing", () => {
    expect(at(keys("ShiftLeft"))).toEqual({ x: 0, y: 0, z: 0 });
  });

  it("opposite keys cancel", () => {
    expect(at(keys("KeyW", "KeyS"))).toEqual({ x: 0, y: 0, z: 0 });
    expect(at(keys("KeyA", "KeyD", "Space", "ControlLeft"))).toEqual({ x: 0, y: 0, z: 0 });
    expect(at(keys("KeyE", "KeyQ"))).toEqual({ x: 0, y: 0, z: 0 });
  });

  it("two keys at once go no faster than one", () => {
    const d = at(keys("KeyW", "KeyD"));
    expect(d.x).toBeGreaterThan(0);
    expect(d.z).toBeLessThan(0);
    expect(Math.hypot(d.x, d.z)).toBeCloseTo(STEP);
    const up = at(keys("KeyW", "Space"));
    expect(Math.hypot(up.y, up.z)).toBeCloseTo(STEP);
  });

  it("goes 4 m/s, or 12 with Shift, at any distance", () => {
    expect(SPEED).toBe(4);
    expect(flyDelta(keys("KeyW"), NORTH, 1 / 60).z).toBeCloseTo(-4 / 60);
    expect(flyDelta(keys("KeyW", "ShiftLeft"), NORTH, 1 / 60).z).toBeCloseTo(-12 / 60);
  });

  it("scales with the frame's delta time and caps a long frame", () => {
    expect(at(keys("KeyW"), NORTH, 0.05).z).toBeCloseTo(-STEP / 2);
    expect(at(keys("KeyW"), NORTH, 5).z).toBeCloseTo(-SPEED * MAX_DELTA_SECONDS);
    expect(at(keys("KeyW"), NORTH, -1).z).toBeCloseTo(0);
  });
});

describe("walkDelta", () => {
  const WALK_STEP = WALK_SPEED * 0.1;
  const walkAt = (set: Set<string>, yaw = NORTH, dt = 0.1) => walkDelta(set, yaw, dt);

  it("walks at 2 m/s, twice that with Shift", () => {
    expect(WALK_SPEED).toBe(2);
    expect(WALK_FAST_FACTOR).toBe(2);
    expect(walkAt(keys("KeyW")).z).toBeCloseTo(-WALK_STEP);
    expect(walkAt(keys("KeyS")).z).toBeCloseTo(WALK_STEP);
    expect(walkAt(keys("KeyD")).x).toBeCloseTo(WALK_STEP);
    expect(walkAt(keys("KeyW", "ShiftRight")).z).toBeCloseTo(-WALK_STEP * 2);
  });

  it("follows the heading and goes no faster on a diagonal", () => {
    expect(walkAt(keys("KeyW"), EAST).x).toBeCloseTo(WALK_STEP);
    const d = walkAt(keys("KeyW", "KeyD"));
    expect(Math.hypot(d.x, d.z)).toBeCloseTo(WALK_STEP);
  });

  it("leaves E, Q, Space and Ctrl out, since walking does not fly", () => {
    expect(walkAt(keys("KeyE", "KeyQ", "Space", "ControlLeft"))).toEqual({ x: 0, z: 0 });
  });

  it("caps a long frame", () => {
    expect(walkAt(keys("KeyW"), NORTH, 5).z).toBeCloseTo(-WALK_SPEED * MAX_DELTA_SECONDS);
  });
});

describe("walkIntent", () => {
  it("jumps on Space and crouches on either Ctrl", () => {
    expect(walkIntent(keys("Space"))).toEqual({ jump: true, crouch: false });
    expect(walkIntent(keys("ControlLeft"))).toEqual({ jump: false, crouch: true });
    expect(walkIntent(keys("ControlRight", "KeyW"))).toEqual({ jump: false, crouch: true });
    expect(walkIntent(keys("KeyE", "KeyQ"))).toEqual({ jump: false, crouch: false });
  });
});

describe("aboveGround", () => {
  it("keeps the eye 0.2 m above the ground", () => {
    expect(MIN_EYE_HEIGHT).toBe(0.2);
    expect(aboveGround(-3)).toBe(0.2);
    expect(aboveGround(0.1)).toBe(0.2);
    expect(aboveGround(0.2)).toBe(0.2);
    expect(aboveGround(1.7)).toBe(1.7);
  });

  it("stops a held Ctrl at the floor", () => {
    let y = 0.5;
    for (let frame = 0; frame < 20; frame += 1) y = aboveGround(y + at(keys("ControlLeft")).y);
    expect(y).toBe(0.2);
  });
});

describe("startsFly", () => {
  const plain = { ctrlKey: false, altKey: false, metaKey: false };
  const free = { editsText: false, takesSpace: false, planOpen: false, takesLetters: false };

  it("accepts every fly key and refuses others", () => {
    for (const code of ["KeyW", "KeyA", "KeyS", "KeyD", "KeyE", "KeyQ", "Space", "ShiftLeft", "ShiftRight"]) {
      expect(startsFly({ code, ...plain }, free)).toBe(true);
    }
    expect(startsFly({ code: "KeyZ", ...plain }, free)).toBe(false);
    expect(startsFly({ code: "Escape", ...plain }, free)).toBe(false);
  });

  it("accepts Ctrl's own keydown, which carries ctrlKey, on either side", () => {
    expect(startsFly({ code: "ControlLeft", ...plain, ctrlKey: true }, free)).toBe(true);
    expect(startsFly({ code: "ControlRight", ...plain, ctrlKey: true }, free)).toBe(true);
  });

  it("ignores any other key with Ctrl held, so Ctrl+Z stays undo and Ctrl+W the browser's", () => {
    for (const code of ["KeyW", "KeyS", "KeyZ", "Space", "KeyE"]) {
      expect(startsFly({ code, ...plain, ctrlKey: true }, free)).toBe(false);
    }
  });

  it("lets Shift join a held Ctrl, so a fast descent does not depend on the order of the presses", () => {
    expect(startsFly({ code: "ShiftLeft", ...plain, ctrlKey: true }, free)).toBe(true);
  });

  it("ignores keys with Alt or Meta held, Ctrl included", () => {
    expect(startsFly({ code: "KeyD", ...plain, altKey: true }, free)).toBe(false);
    expect(startsFly({ code: "KeyS", ...plain, metaKey: true }, free)).toBe(false);
    expect(startsFly({ code: "ControlLeft", ...plain, ctrlKey: true, altKey: true }, free)).toBe(false);
  });

  it("ignores every key in a text field", () => {
    for (const code of ["KeyW", "Space", "ControlLeft", "ShiftLeft"]) {
      expect(startsFly({ code, ...plain, ctrlKey: code === "ControlLeft" }, { ...free, editsText: true })).toBe(false);
    }
  });

  it("leaves Space to a focused button or other control, and only Space", () => {
    const onButton = { ...free, takesSpace: true };
    expect(startsFly({ code: "Space", ...plain }, onButton)).toBe(false);
    expect(startsFly({ code: "KeyW", ...plain }, onButton)).toBe(true);
    expect(startsFly({ code: "ControlLeft", ...plain, ctrlKey: true }, onButton)).toBe(true);
  });

  it("leaves the letter keys to a focused select, and only the letter keys", () => {
    const onSelect = { ...free, takesLetters: true };
    for (const code of ["KeyW", "KeyA", "KeyS", "KeyD", "KeyE", "KeyQ"]) {
      expect(startsFly({ code, ...plain }, onSelect)).toBe(false);
    }
    expect(startsFly({ code: "ShiftLeft", ...plain }, onSelect)).toBe(true);
    expect(startsFly({ code: "ControlLeft", ...plain, ctrlKey: true }, onSelect)).toBe(true);
  });

  it("ignores every key while the plan is open", () => {
    for (const code of ["KeyW", "Space", "ControlLeft"]) {
      expect(startsFly({ code, ...plain, ctrlKey: code === "ControlLeft" }, { ...free, planOpen: true })).toBe(false);
    }
  });
});

describe("togglesWalk", () => {
  const g = { code: "KeyG", ctrlKey: false, altKey: false, metaKey: false, repeat: false };
  const free = { editsText: false, takesSpace: false, planOpen: false, takesLetters: false };

  it("is G, once a press", () => {
    expect(togglesWalk(g, free)).toBe(true);
    expect(togglesWalk({ ...g, repeat: true }, free)).toBe(false);
    expect(togglesWalk({ ...g, code: "KeyH" }, free)).toBe(false);
  });

  it("is ignored with Ctrl, Alt or Meta, in a text field, on a select and while the plan is open", () => {
    expect(togglesWalk({ ...g, ctrlKey: true }, free)).toBe(false);
    expect(togglesWalk({ ...g, altKey: true }, free)).toBe(false);
    expect(togglesWalk({ ...g, metaKey: true }, free)).toBe(false);
    expect(togglesWalk(g, { ...free, editsText: true })).toBe(false);
    expect(togglesWalk(g, { ...free, takesLetters: true })).toBe(false);
    expect(togglesWalk(g, { ...free, planOpen: true })).toBe(false);
  });

  it("works on a control that only takes Space", () => {
    expect(togglesWalk(g, { ...free, takesSpace: true })).toBe(true);
  });
});

describe("isDownKey", () => {
  it("is either Ctrl and nothing else", () => {
    expect(isDownKey("ControlLeft")).toBe(true);
    expect(isDownKey("ControlRight")).toBe(true);
    expect(isDownKey("KeyQ")).toBe(false);
  });
});
