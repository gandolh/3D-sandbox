import { degToRad, type SceneDocument, Wall, wallEnds } from "@solstice/schema";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { deriveColliders, wallColliders } from "../src/colliders.js";
import { initPhysics, PhysicsWorld } from "../src/world.js";
import { baseScene } from "./fixtures.js";

const CHAIR: [number, number, number] = [0.25, 0.4, 0.25];

let world: PhysicsWorld;

beforeAll(async () => {
  await initPhysics();
  world = await PhysicsWorld.create(baseScene());
});

afterAll(() => world.dispose());

describe("building the world", () => {
  it("creates a collider for every derived descriptor", () => {
    expect(world.colliderCount).toBe(deriveColliders(baseScene()).length);
    expect(world.colliderCount).toBeGreaterThan(4);
  });
});

describe("dropping things", () => {
  it("settles a box on the floor slab", () => {
    const result = world.dropToRest([3, 4, 2.5], { halfExtents: CHAIR });
    expect(result.settled).toBe(true);
    expect(result.position[1]).toBeCloseTo(CHAIR[1], 1);
    expect(result.restingOn).toBe("slab-1");
  });

  it("does not drift while falling straight down", () => {
    const result = world.dropToRest([3, 4, 2.5], { halfExtents: CHAIR });
    expect(result.position[0]).toBeCloseTo(3, 1);
    expect(result.position[2]).toBeCloseTo(2.5, 1);
  });

  it("lands on top of a wall when dropped onto one", () => {
    const result = world.dropToRest([6, 6, 2.5], { halfExtents: CHAIR });
    expect(result.settled).toBe(true);
    expect(result.position[1]).toBeGreaterThan(2.7);
    expect(result.restingOn).toBe("W-02");
  });

  it("falls through a doorway to the floor", () => {
    const result = world.dropToRest([3, 1.5, 0], { halfExtents: [0.2, 0.3, 0.1] });
    expect(result.settled).toBe(true);
    expect(result.position[1]).toBeLessThan(0.6);
    expect(result.restingOn).toBe("slab-1");
  });

  it("is stopped by the lintel above that same doorway", () => {
    const result = world.dropToRest([3, 4, 0], { halfExtents: [0.2, 0.3, 0.1] });
    expect(result.position[1]).toBeGreaterThan(2.5);
    expect(result.restingOn).toBe("W-01");
  });

  it("is stopped by the solid wall beside the doorway", () => {
    const result = world.dropToRest([1, 4, 0], { halfExtents: [0.2, 0.3, 0.1] });
    expect(result.settled).toBe(true);
    expect(result.position[1]).toBeGreaterThan(2.5);
    expect(result.restingOn).toBe("W-01");
  });

  it("settles on bare terrain away from the building", () => {
    const result = world.dropToRest([-10, 3, -10], { halfExtents: CHAIR });
    expect(result.settled).toBe(true);
    expect(result.position[1]).toBeCloseTo(CHAIR[1], 1);
    expect(result.restingOn).toBe("terrain");
  });

  it("lands on a neighbouring mass rather than inside it", () => {
    const result = world.dropToRest([24, 12, 23], { halfExtents: CHAIR });
    expect(result.settled).toBe(true);
    expect(result.position[1]).toBeGreaterThan(6);
    expect(result.restingOn).toBe("n-01");
  });

  it("is deterministic", () => {
    const a = world.dropToRest([3, 4, 2.5], { halfExtents: CHAIR });
    const b = world.dropToRest([3, 4, 2.5], { halfExtents: CHAIR });
    expect(a.position[1]).toBeCloseTo(b.position[1], 6);
    expect(a.steps).toBe(b.steps);
  });

  it("reports failure rather than spinning forever", () => {
    const result = world.dropToRest([3, 400, 2.5], { halfExtents: CHAIR, maxSteps: 5 });
    expect(result.settled).toBe(false);
    expect(result.steps).toBe(5);
  });
});

describe("overlap queries", () => {
  it("reports an overlap inside a wall", () => {
    expect(world.overlaps([1, 1.2, 0], [0.2, 0.3, 0.2])).toBe(true);
  });

  it("reports no overlap in clear air inside the room", () => {
    expect(world.overlaps([3, 1.5, 2.5], [0.2, 0.3, 0.2])).toBe(false);
  });

  it("reports no overlap in the doorway itself", () => {
    expect(world.overlaps([3, 1, 0], [0.2, 0.3, 0.08])).toBe(false);
  });

  it("reports an overlap below ground", () => {
    expect(world.overlaps([-20, -1, -20], [0.5, 0.5, 0.5])).toBe(true);
  });

  it("finds wall in the outside corner, where square ends left a notch", async () => {
    const level = { id: "L1", name: "Ground", elevation: 0, height: 2.7, walls: [], slabs: [] };
    const a = Wall.parse({ id: "W-a", start: [0, 0], end: [6, 0], thickness: 0.24, material: "m" });
    const b = Wall.parse({ id: "W-b", start: [0, -4], end: [0, 0], thickness: 0.24, material: "m" });
    const corner = await PhysicsWorld.fromColliders(
      [a, b].flatMap((w) => wallColliders(w, level as never, wallEnds(w, [a, b]))),
    );
    expect(corner.overlaps([-0.08, 1.2, 0.04], [0.01, 0.1, 0.01])).toBe(true);
    expect(corner.overlaps([-0.2, 1.2, 0.2], [0.01, 0.1, 0.01])).toBe(false);
  });
});

describe("the reference scene", () => {
  it("builds a world and nothing about it touches the document", async () => {
    const doc = baseScene();
    const before = JSON.stringify(doc);
    const scene = await PhysicsWorld.create(doc);
    scene.dropToRest([3, 4, 2.5], { halfExtents: CHAIR });
    expect(JSON.stringify(doc)).toBe(before);
    scene.dispose();
  });
});

describe("resting positions are snapped to the surface", () => {
  it("puts a box exactly its own half-height above the slab", () => {
    const result = world.dropToRest([3, 4, 2.5], { halfExtents: CHAIR });
    expect(result.position[1]).toBeCloseTo(CHAIR[1], 4);
  });

  it("puts a box exactly on the terrain", () => {
    const result = world.dropToRest([-12, 3, -12], { halfExtents: CHAIR });
    expect(result.position[1]).toBeCloseTo(CHAIR[1], 4);
  });

  it("scales the resting height with the box", () => {
    const tall: [number, number, number] = [0.3, 1.1, 0.3];
    const result = world.dropToRest([3, 6, 2.5], { halfExtents: tall });
    expect(result.position[1]).toBeCloseTo(tall[1], 4);
  });
});

describe("placements collide with each other", () => {
  const sizes = {
    get: (id: string) => (id === "a/table" ? ([1.4, 0.75, 0.9] as const) : undefined),
  };

  const withTable = (): SceneDocument => {
    const doc = baseScene();
    return {
      ...doc,
      subject: {
        ...doc.subject,
        placements: [{ id: "table-01", asset: "a/table", position: [2, 0, 2], rotationY: 0, scale: 1 }],
      },
    };
  };

  it("rests a dropped box on a table rather than through it", async () => {
    const world = await PhysicsWorld.create(withTable(), sizes);
    const result = world.dropToRest([2, 3, 2], { halfExtents: [0.08, 0.08, 0.08] });
    expect(result.restingOn).toBe("table-01");
    expect(result.position[1]).toBeCloseTo(0.75 + 0.08, 3);
    world.dispose();
  });

  it("falls to the floor when it misses the table", async () => {
    const world = await PhysicsWorld.create(withTable(), sizes);
    const result = world.dropToRest([2, 3, 4.2], { halfExtents: [0.08, 0.08, 0.08] });
    expect(result.restingOn).not.toBe("table-01");
    expect(result.position[1]).toBeCloseTo(0.08, 2);
    world.dispose();
  });

  it("ignores placements when no sizes are supplied", async () => {
    const world = await PhysicsWorld.create(withTable());
    const result = world.dropToRest([2, 3, 2], { halfExtents: [0.08, 0.08, 0.08] });
    expect(result.restingOn).not.toBe("table-01");
    world.dispose();
  });
});

describe("a rotated drop", () => {
  const sizes = {
    get: (id: string) => (id === "a/table" ? ([1, 0.75, 1] as const) : undefined),
  };
  const BENCH: [number, number, number] = [1.5, 0.2, 0.2];
  const TABLE_TOP = 0.75;

  let tabled: PhysicsWorld;
  beforeAll(async () => {
    const doc = baseScene();
    tabled = await PhysicsWorld.create(
      {
        ...doc,
        subject: {
          ...doc.subject,
          placements: [{ id: "table", asset: "a/table", position: [1.5, 0, 2.5], rotationY: 0, scale: 1 }],
        },
      },
      sizes,
    );
  });
  afterAll(() => tabled.dispose());

  const drop = (x: number, z: number, degrees: number) =>
    tabled.dropToRest([x, 3, z], { halfExtents: BENCH, rotationY: degToRad(degrees) });

  it("lands a bench on the table when it reaches it", () => {
    const result = drop(2.7, 2.5, 0);
    expect(result.restingOn).toBe("table");
    expect(result.position[1]).toBeCloseTo(TABLE_TOP + BENCH[1], 3);
  });

  it("lands the same bench turned 90° on the floor, because it no longer reaches", () => {
    const result = drop(2.7, 2.5, 90);
    expect(result.restingOn).not.toBe("table");
    expect(result.position[1]).toBeCloseTo(BENCH[1], 3);
  });

  it("lands a bench on the table only once it is turned to reach it", () => {
    expect(drop(1.5, 3.8, 0).restingOn).not.toBe("table");
    const turned = drop(1.5, 3.8, 90);
    expect(turned.restingOn).toBe("table");
    expect(turned.position[1]).toBeCloseTo(TABLE_TOP + BENCH[1], 3);
  });

  it("finds a table under the middle of a bench resting across it", () => {
    const result = drop(1.5, 2.5, 0);
    expect(result.restingOn).toBe("table");
    expect(result.position[1]).toBeCloseTo(TABLE_TOP + BENCH[1], 3);
  });
});

describe("ignoreEntity", () => {
  const sizes = {
    get: (id: string) => (id === "a/bench" ? ([1.6, 0.85, 0.6] as const) : undefined),
  };

  const withBench = (): SceneDocument => {
    const doc = baseScene();
    return {
      ...doc,
      subject: {
        ...doc.subject,
        placements: [{ id: "bench-01", asset: "a/bench", position: [2, 0.5, 2], rotationY: 0, scale: 1 }],
      },
    };
  };

  it("lands on its own collider without it", async () => {
    const world = await PhysicsWorld.create(withBench(), sizes);
    const result = world.dropToRest([2, 2.5, 2], { halfExtents: [0.8, 0.425, 0.3] });
    expect(result.restingOn).toBe("bench-01");
    expect(result.position[1]).toBeCloseTo(1.35 + 0.425, 2);
    world.dispose();
  });

  it("reaches the floor when told to ignore itself", async () => {
    const world = await PhysicsWorld.create(withBench(), sizes);
    const result = world.dropToRest([2, 0.5, 2], {
      halfExtents: [0.8, 0.425, 0.3],
      ignoreEntity: "bench-01",
    });
    expect(result.restingOn).not.toBe("bench-01");
    expect(result.position[1]).toBeCloseTo(0.425, 2);
    world.dispose();
  });

  it("re-enables what it muted, so a second drop is unaffected", async () => {
    const world = await PhysicsWorld.create(withBench(), sizes);
    world.dropToRest([2, 0.5, 2], { halfExtents: [0.8, 0.425, 0.3], ignoreEntity: "bench-01" });
    const after = world.dropToRest([2, 3, 2], { halfExtents: [0.08, 0.08, 0.08] });
    expect(after.restingOn).toBe("bench-01");
    world.dispose();
  });
});

describe("what a box is resting on, when it is not resting on its middle", () => {
  const sizes = {
    get: (id: string) =>
      id === "a/chair" ? ([0.78, 0.86, 0.83] as const) : id === "a/post" ? ([0.3, 0.6, 0.3] as const) : undefined,
  };

  const withChair = (rotationY: number): SceneDocument => {
    const doc = baseScene();
    return {
      ...doc,
      subject: {
        ...doc.subject,
        placements: [{ id: "chair-01", asset: "a/chair", position: [2, 0, 2], rotationY, scale: 1 }],
      },
    };
  };

  it("names the thing holding up a corner, not the empty space under the middle", async () => {
    const world = await PhysicsWorld.create(withChair(0), sizes);
    const result = world.dropToRest([2.9, 3, 2], { halfExtents: [0.6, 0.225, 0.3] });
    expect(result.settled).toBe(true);
    expect(result.restingOn).toBe("chair-01");
    expect(result.position[1]).toBeCloseTo(0.86 + 0.225, 2);
    world.dispose();
  });

  it("still reports the floor for a box that clears the chair entirely", async () => {
    const world = await PhysicsWorld.create(withChair(0), sizes);
    const result = world.dropToRest([5, 3, 2], { halfExtents: [0.6, 0.225, 0.3] });
    expect(result.restingOn).toBe("slab-1");
    expect(result.position[1]).toBeCloseTo(0.225, 2);
    world.dispose();
  });

  it("sees a rotated neighbour, whose footprint is wider than its own sides", async () => {
    const world = await PhysicsWorld.create(withChair(152), sizes);
    const straight = await PhysicsWorld.create(withChair(0), sizes);
    const at = (w: PhysicsWorld) => w.dropToRest([2.52, 3, 2], { halfExtents: [0.1, 0.1, 0.1] }).restingOn;
    expect(at(straight)).toBe("slab-1");
    expect(at(world)).toBe("chair-01");
    world.dispose();
    straight.dispose();
  });

  it("takes the highest support under the footprint, not the first one found", async () => {
    const doc = baseScene();
    const bridged: SceneDocument = {
      ...doc,
      subject: {
        ...doc.subject,
        placements: [
          { id: "tall", asset: "a/chair", position: [2, 0, 2], rotationY: 0, scale: 1 },
          { id: "short", asset: "a/post", position: [3.4, 0, 2], rotationY: 0, scale: 1 },
        ],
      },
    };
    const world = await PhysicsWorld.create(bridged, sizes);
    const result = world.dropToRest([2.7, 3, 2], { halfExtents: [0.75, 0.1, 0.3] });
    expect(result.restingOn).toBe("tall");
    expect(result.position[1]).toBeCloseTo(0.86 + 0.1, 2);
    world.dispose();
  });
});
