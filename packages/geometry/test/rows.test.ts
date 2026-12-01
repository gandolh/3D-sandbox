import { ScatterField } from "@solstice/schema";
import { describe, expect, it } from "vitest";
import { scatterInstances } from "../src/context/scatter.js";

const field = (over: Partial<ScatterField> = {}): ScatterField => ({
  id: "orchard",
  assets: ["apple", "pear"],
  area: [
    [0, 0],
    [30, 0],
    [30, 20],
    [0, 20],
  ],
  density: 1,
  seed: 7,
  scaleRange: [0.9, 1.1],
  arrangement: "rows",
  rowSpacing: [6, 5],
  height: 6,
  exclude: [],
  ...over,
});

describe("row-arranged scatter", () => {
  it("plants on a lattice set by spacing, not by density", () => {
    expect(scatterInstances(field())).toHaveLength(20);
    expect(scatterInstances(field({ density: 50 }))).toHaveLength(20);
  });

  it("keeps rows straight: every row shares one z, within the jitter", () => {
    const rows = new Map<number, number[]>();
    for (const i of scatterInstances(field())) {
      const band = Math.floor(i.position[2] / 5);
      rows.set(band, [...(rows.get(band) ?? []), i.position[2]]);
    }
    expect(rows.size).toBe(4);
    for (const zs of rows.values()) {
      expect(Math.max(...zs) - Math.min(...zs)).toBeLessThan(5 / 2);
    }
  });

  it("is deterministic in the seed", () => {
    expect(scatterInstances(field())).toEqual(scatterInstances(field()));
    expect(scatterInstances(field({ seed: 8 }))).not.toEqual(scatterInstances(field()));
  });

  it("respects exclusions", () => {
    const withHole = scatterInstances(
      field({
        exclude: [
          [
            [0, 0],
            [30, 0],
            [30, 10],
            [0, 10],
          ],
        ],
      }),
    );
    expect(withHole.length).toBeLessThan(20);
    expect(withHole.every((i) => i.position[2] > 10)).toBe(true);
  });

  it("leaves random arrangement alone", () => {
    const random = scatterInstances(field({ arrangement: "random", density: 10 }));
    expect(random).toHaveLength(60);
  });
});

describe("the sampler cannot be asked for more than it can draw", () => {
  const bigField = (over: Record<string, unknown>) =>
    ScatterField.parse({
      id: "bed",
      assets: ["a"],
      area: [
        [0, 0],
        [0, 1000],
        [1000, 1000],
        [1000, 0],
      ],
      density: 1000,
      ...over,
    });

  it("clamps a scattered field the linter would have refused", { timeout: 5000 }, () => {
    const instances = scatterInstances(bigField({}));
    expect(instances.length).toBeLessThanOrEqual(200_000);
    expect(instances.length).toBeGreaterThan(0);
  });

  it("refuses a lattice past the ceiling rather than walking it", { timeout: 5000 }, () => {
    expect(() => scatterInstances(bigField({ arrangement: "rows", rowSpacing: [0.1, 0.1] }))).toThrow(RangeError);
  });
});
