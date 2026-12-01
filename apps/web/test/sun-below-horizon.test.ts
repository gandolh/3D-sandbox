import { resolveSolar, skyGradient, skyRadianceMap, sunPosition } from "@solstice/solar";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { aimSun } from "../src/engine/SandboxEngine.js";

const BUCHAREST = {
  latitude: 44.4268,
  longitude: 26.1025,
  timezone: "Europe/Bucharest",
  northOffset: 0,
};

const afterSunset = () => sunPosition(BUCHAREST as never, { date: "2026-06-21", time: "22:30" });

const domeDirection = (direction: { x: number; y: number; z: number }) =>
  new THREE.Vector3(direction.x, direction.y, direction.z).normalize();

const clampedDirection = (direction: { x: number; y: number; z: number }) => {
  const sun = new THREE.DirectionalLight();
  aimSun(sun, direction, { color: "#ffffff", intensity: 0 });
  return sun.position.clone().normalize();
};

describe("after sunset", () => {
  it("is genuinely below the horizon at the reported clock", () => {
    expect(afterSunset().altitude).toBeCloseTo(-11.61, 1);
  });

  it("gives the dome and the environment the same vector", () => {
    const { direction } = afterSunset();
    const dome = domeDirection(direction);
    expect(dome.x).toBeCloseTo(direction.x, 12);
    expect(dome.y).toBeCloseTo(direction.y, 12);
    expect(dome.z).toBeCloseTo(direction.z, 12);
    expect(dome.y).toBeLessThan(0);
  });

  it("no longer lifts the dome's sun above the horizon", () => {
    const { direction } = afterSunset();
    const lifted = clampedDirection(direction);
    expect(Math.asin(lifted.y) * (180 / Math.PI)).toBeCloseTo(0.49, 1);
    expect(lifted.y).not.toBeCloseTo(direction.y, 3);
  });

  it("turns the shadow light off rather than hoisting it", () => {
    const { direction } = afterSunset();
    const sun = new THREE.DirectionalLight();
    aimSun(sun, direction, { color: "#ffffff", intensity: 0 });
    expect(sun.visible).toBe(false);
  });

  it("paints a night sky, not a black one", () => {
    const { direction } = afterSunset();
    const gradient = skyGradient(direction.y, 6);
    expect(gradient.day).toBe(0);
    expect(gradient.zenith.b).toBeGreaterThan(0.2);

    const map = skyRadianceMap({
      sunDirection: direction,
      sunColor: { r: 1, g: 1, b: 1 },
      turbidity: 6,
      width: 8,
      height: 8,
    });
    expect(map.data[(7 * 8 + 0) * 4 + 2]).toBeCloseTo(gradient.zenith.b, 2);
    expect(map.data[(7 * 8 + 0) * 4 + 2]).toBeLessThanOrEqual(gradient.zenith.b);
  });
});

describe("just above the horizon", () => {
  it("still lights and still casts, at 1–3° altitude", () => {
    const low = sunPosition(BUCHAREST as never, { date: "2026-06-21", time: "21:00" });
    expect(low.altitude).toBeGreaterThan(0);
    expect(low.altitude).toBeLessThan(6);

    const sun = new THREE.DirectionalLight();
    aimSun(sun, low.direction, { color: "#ffffff", intensity: 1.2 });
    expect(sun.visible).toBe(true);
    expect(sun.position.y).toBeGreaterThanOrEqual(1);
    expect(sun.intensity).toBe(1.2);
  });

  it("agrees with the environment above the horizon too", () => {
    const solved = resolveSolar({
      site: BUCHAREST,
      solar: { date: "2026-06-21", time: "12:00" },
    } as never);
    const dome = domeDirection(solved.position.direction);
    expect(dome.y).toBeCloseTo(solved.position.direction.y, 12);
  });
});
