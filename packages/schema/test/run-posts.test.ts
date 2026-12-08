import { describe, expect, it } from "vitest";
import { verandaBays, verandaPosts } from "../src/index.js";

describe("verandaPosts", () => {
  it("stands a post at each bay end, the run's start included", () => {
    const posts = verandaPosts({
      path: [
        [0, 0],
        [0, -6],
      ],
      spacing: 2,
    });
    expect(posts.map((p) => p.centre)).toEqual([
      [0, 0],
      [0, -2],
      [0, -4],
      [0, -6],
    ]);
    expect(posts.every((p) => p.direction[0] === 0 && p.direction[1] === -1)).toBe(true);
  });

  it("shares the corner post between two segments, and skips a segment of no length", () => {
    const posts = verandaPosts({
      path: [
        [0, 0],
        [0, 0],
        [4, 0],
        [4, 3],
      ],
      spacing: 2,
    });
    expect(posts.map((p) => p.centre)).toEqual([
      [0, 0],
      [2, 0],
      [4, 0],
      [4, 1.5],
      [4, 3],
    ]);
    expect(posts.at(-1)?.direction).toEqual([0, 1]);
  });

  it("rounds the bays to the spacing and never has fewer than one", () => {
    expect(verandaBays(8, 2)).toBe(4);
    expect(verandaBays(8, 3)).toBe(3);
    expect(verandaBays(0.5, 3)).toBe(1);
  });
});
