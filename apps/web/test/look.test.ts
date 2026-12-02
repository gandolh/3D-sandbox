import type { Shot } from "@solstice/schema";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import {
  along,
  CLICK_SLOP_PX,
  forwardOf,
  isClick,
  LOOK_RADIANS_PER_PIXEL,
  lookFrom,
  MAX_PITCH,
  panDelta,
  PAN_METRES_PER_PIXEL,
  PINCH_METRES_PER_PIXEL,
  rightOf,
  turn,
  twoFingerStep,
  upOf,
  wheelMetres,
} from "../src/engine/look.js";
import { shotCamera } from "../src/engine/shot.js";

const DEGREE = Math.PI / 180;
const level = { yaw: 0, pitch: 0 };
const v = (x: number, y: number, z: number) => ({ x, y, z });
const wheel = (deltaY: number, over: Partial<Parameters<typeof wheelMetres>[0]> = {}) =>
  wheelMetres({ deltaX: 0, deltaY, deltaMode: 0, shiftKey: false, ...over });

describe("turn", () => {
  it("turns a quarter of a degree a pixel", () => {
    expect(LOOK_RADIANS_PER_PIXEL).toBeCloseTo(0.25 * DEGREE);
    expect(turn(level, 40, 0).yaw).toBeCloseTo(10 * DEGREE);
    expect(turn(level, 0, 40).pitch).toBeCloseTo(10 * DEGREE);
  });

  it("follows the pointer: a drag right turns left, a drag down looks up", () => {
    expect(forwardOf(turn(level, 100, 0)).x).toBeLessThan(0);
    expect(forwardOf(turn(level, 0, 100)).y).toBeGreaterThan(0);
  });

  it("clamps the pitch at 89 degrees each way", () => {
    expect(MAX_PITCH).toBeCloseTo(89 * DEGREE);
    expect(turn(level, 0, 10_000).pitch).toBeCloseTo(89 * DEGREE);
    expect(turn(level, 0, -10_000).pitch).toBeCloseTo(-89 * DEGREE);
    expect(turn({ yaw: 0, pitch: 89 * DEGREE }, 0, 1).pitch).toBeCloseTo(89 * DEGREE);
  });

  it("keeps the yaw within a turn either side", () => {
    const spun = turn(level, 3 * 360 * 4 + 40, 0).yaw;
    expect(spun).toBeCloseTo(10 * DEGREE);
  });
});

describe("lookFrom", () => {
  it("faces north, east and down the way the axes say", () => {
    const north = lookFrom(v(0, 0, 0), v(0, 0, -5));
    expect(north?.yaw).toBeCloseTo(0);
    expect(north?.pitch).toBeCloseTo(0);
    const east = lookFrom(v(0, 0, 0), v(5, 0, 0));
    expect(east?.yaw).toBeCloseTo(-Math.PI / 2);
    expect(lookFrom(v(0, 5, 0), v(0, 0, -5))?.pitch).toBeCloseTo(-45 * DEGREE);
  });

  it("clamps a view straight down to 89 degrees", () => {
    expect(lookFrom(v(0, 10, 0), v(0, 0, 0))?.pitch).toBeCloseTo(-89 * DEGREE);
  });

  it("gives nothing when the target is the eye", () => {
    expect(lookFrom(v(1, 2, 3), v(1, 2, 3))).toBeNull();
  });

  it("faces each shot the way the render camera does", () => {
    const shots: Shot["camera"][] = [
      { position: [-16, 9, -15], target: [0, 2, 0], focalLength: 50 },
      { position: [40, 34, 22], target: [0, 0, -26], focalLength: 24 },
      { position: [1.2, 1.72, -0.8], target: [1.2, 1.6, -20], focalLength: 35 },
      { position: [13.5, 4.4, -41.5], target: [-1.8, 2.4, -30.6], focalLength: 35 },
      { position: [-14.5, 6.2, 12.8], target: [0, 2.4, 0], focalLength: 35 },
    ];
    for (const camera of shots) {
      const shot: Shot = { id: "s", name: "S", camera, render: { width: 1920, height: 1080, samples: 64 } };
      const rendered = new THREE.Vector3();
      shotCamera(shot).getWorldDirection(rendered);
      const look = lookFrom(v(...camera.position), v(...camera.target));
      if (look === null) throw new Error("a shot looks at its own eye");
      const forward = forwardOf(look);
      expect(forward.x).toBeCloseTo(rendered.x, 6);
      expect(forward.y).toBeCloseTo(rendered.y, 6);
      expect(forward.z).toBeCloseTo(rendered.z, 6);
    }
  });
});

describe("the view's axes", () => {
  it("match a three camera turned by Euler(pitch, yaw, 0, YXZ)", () => {
    const look = { yaw: 0.7, pitch: -0.4 };
    const camera = new THREE.PerspectiveCamera();
    camera.rotation.set(look.pitch, look.yaw, 0, "YXZ");
    camera.updateMatrixWorld();
    const x = new THREE.Vector3();
    const y = new THREE.Vector3();
    const z = new THREE.Vector3();
    camera.matrixWorld.extractBasis(x, y, z);
    expect(rightOf(look).x).toBeCloseTo(x.x);
    expect(rightOf(look).z).toBeCloseTo(x.z);
    expect(upOf(look).x).toBeCloseTo(y.x);
    expect(upOf(look).y).toBeCloseTo(y.y);
    expect(upOf(look).z).toBeCloseTo(y.z);
    expect(forwardOf(look).x).toBeCloseTo(-z.x);
    expect(forwardOf(look).y).toBeCloseTo(-z.y);
    expect(forwardOf(look).z).toBeCloseTo(-z.z);
  });
});

describe("panDelta", () => {
  it("slides along the camera's own right and up, following the pointer", () => {
    expect(panDelta(level, 100, 0).x).toBeCloseTo(-100 * PAN_METRES_PER_PIXEL);
    expect(panDelta(level, 0, 100).y).toBeCloseTo(100 * PAN_METRES_PER_PIXEL);
    const down = { yaw: 0, pitch: -60 * DEGREE };
    const lifted = panDelta(down, 0, 100);
    expect(lifted.y).toBeCloseTo(100 * PAN_METRES_PER_PIXEL * Math.cos(60 * DEGREE));
    expect(lifted.z).toBeLessThan(0);
  });
});

describe("wheelMetres", () => {
  it("moves half a metre a notch, forward when the wheel rolls away", () => {
    expect(wheel(-100)).toBeCloseTo(0.5);
    expect(wheel(100)).toBeCloseTo(-0.5);
  });

  it("goes three times as far with Shift, reading deltaX where Chrome moves Shift+wheel", () => {
    expect(wheel(-100, { shiftKey: true })).toBeCloseTo(1.5);
    expect(wheel(0, { shiftKey: true, deltaX: -100 })).toBeCloseTo(1.5);
    expect(wheel(0, { deltaX: -100 })).toBeCloseTo(0);
  });

  it("reads three lines as a notch and caps a burst at three notches", () => {
    expect(wheel(-3, { deltaMode: 1 })).toBeCloseTo(0.5);
    expect(wheel(-1, { deltaMode: 2 })).toBeCloseTo(0.5);
    expect(wheel(-1000)).toBeCloseTo(1.5);
  });

  it("moves a trackpad's small deltas a little", () => {
    expect(wheel(-10)).toBeCloseTo(0.05);
  });
});

describe("isClick", () => {
  it("is a press that moved less than 4 px", () => {
    expect(CLICK_SLOP_PX).toBe(4);
    expect(isClick({ x: 10, y: 10 }, { x: 10, y: 10 })).toBe(true);
    expect(isClick({ x: 10, y: 10 }, { x: 12, y: 13 })).toBe(true);
    expect(isClick({ x: 10, y: 10 }, { x: 14, y: 10 })).toBe(false);
    expect(isClick({ x: 10, y: 10 }, { x: 13, y: 13 })).toBe(false);
  });
});

describe("twoFingerStep", () => {
  it("pans by the midpoint and moves along the view by the spread", () => {
    const before = [
      { x: 100, y: 100 },
      { x: 200, y: 100 },
    ] as const;
    const panned = twoFingerStep(before, [
      { x: 110, y: 120 },
      { x: 210, y: 120 },
    ]);
    expect(panned).toEqual({ dx: 10, dy: 20, metres: 0 });
    const spread = twoFingerStep(before, [
      { x: 50, y: 100 },
      { x: 250, y: 100 },
    ]);
    expect(spread.dx).toBe(0);
    expect(spread.metres).toBeCloseTo(100 * PINCH_METRES_PER_PIXEL);
  });
});

describe("along", () => {
  it("moves along the view direction, pitch included", () => {
    const d = along({ yaw: 0, pitch: -45 * DEGREE }, 2);
    expect(d.y).toBeCloseTo(-Math.SQRT2);
    expect(d.z).toBeCloseTo(-Math.SQRT2);
  });
});
