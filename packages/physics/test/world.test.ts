import { readFileSync } from "node:fs";
import { degToRad, SceneDocument, Wall, wallEnds } from "@solstice/schema";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { type CuboidCollider, deriveColliders, wallColliders } from "../src/colliders.js";
import { initPhysics, PhysicsWorld, WALKER, type WalkIntent, type Walker } from "../src/world.js";
import { baseScene } from "./fixtures.js";

const CHAIR: [number, number, number] = [0.25, 0.4, 0.25];

/** A scene document before it is parsed, with the lists the tests fill in. */
interface RawLevel {
  slabs: object[];
  [key: string]: unknown;
}
interface Raw {
  subject: { levels: [RawLevel, ...RawLevel[]]; fixtures?: object[]; placements?: object[] };
}

const rectangle = (minX: number, minZ: number, maxX: number, maxZ: number): [number, number][] => [
  [minX, minZ],
  [maxX, minZ],
  [maxX, maxZ],
  [minX, maxZ],
];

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

describe("a dropped box that does not slide", () => {
  /** Against the wall W-02, whose inner face is at X 5.88, and in its corner with W-01, whose face is at Z 0.12. */
  const FLUSH_X = 5.63;
  const FLUSH_Z = 0.37;

  const across = (from: [number, number, number], rotationY = 0): [number, number] => {
    const { position } = world.dropToRest(from, { halfExtents: CHAIR, rotationY });
    return [position[0], position[2]];
  };

  it("comes back with the X and the Z it was given, to the last digit", () => {
    expect(across([-3.7, 2, 2.3])).toEqual([-3.7, 2.3]);
  });

  it("does so when it is turned", () => {
    expect(across([-3.7, 2, 2.3], degToRad(40))).toEqual([-3.7, 2.3]);
  });

  it("stays where it was pushed to when it starts inside a wall", () => {
    const [x, z] = across([5.7, 1, 2.5]);
    expect(x).toBeCloseTo(FLUSH_X, 3);
    expect(z).toBeCloseTo(2.5, 3);
  });

  it("has slid from 1 mm on, not below it", () => {
    expect(across([FLUSH_X + 0.0008, 1, 2.5])).toEqual([FLUSH_X + 0.0008, 2.5]);
    expect(across([FLUSH_X + 0.0012, 1, 2.5])[0]).toBeCloseTo(FLUSH_X, 4);
  });

  it("adds the slide along X to the one along Z", () => {
    const [x, z] = across([FLUSH_X + 0.0008, 1, FLUSH_Z - 0.0008]);
    expect(x).toBeCloseTo(FLUSH_X, 4);
    expect(z).toBeCloseTo(FLUSH_Z, 4);
  });
});

describe("a floor finish and a rug under a dropped box", () => {
  const FINISHED_X = 1.5;
  const BARE_X = 4.5;
  /** 0.6 m along X and 1.6 m along Z, as it is turned. */
  const TURNED_RUG = {
    id: "rug-1",
    kind: "rug",
    position: [1.5, 0.01, 3.5],
    width: 1.6,
    depth: 0.6,
    rotationY: 90,
    material: "m",
  };
  const sizes = {
    get: (id: string) => (id === "a/table" ? ([1.4, 0.75, 0.9] as const) : undefined),
  };

  const rooms = () => [
    { id: "r-finished", name: "Finished", use: "living", polygon: rectangle(0, 0, 3, 5), floor: "m" },
    { id: "r-bare", name: "Bare", use: "hall", polygon: rectangle(3, 0, 6, 5) },
  ];

  const dropIn = async (fixtures: object[], from: [number, number, number], change: (doc: Raw) => void = () => {}) => {
    const doc = structuredClone(baseScene()) as unknown as Raw;
    doc.subject.levels[0].rooms = rooms();
    doc.subject.fixtures = fixtures;
    change(doc);
    const house = await PhysicsWorld.create(SceneDocument.parse(doc), sizes);
    const { position, restingOn } = house.dropToRest(from, { halfExtents: CHAIR });
    house.dispose();
    return { bottom: position[1] - CHAIR[1], restingOn };
  };

  it("stands it on the finish, 1 cm above the slab it still names", async () => {
    const { bottom, restingOn } = await dropIn([], [FINISHED_X, 2, 2.5]);
    expect(bottom).toBeCloseTo(0.01, 4);
    expect(restingOn).toBe("slab-1");
  });

  it("stands it on the slab in a room without a finish", async () => {
    const { bottom } = await dropIn([], [BARE_X, 2, 2.5]);
    expect(bottom).toBeCloseTo(0, 4);
  });

  it("stands it on a rug that lies on the finish, along the way the rug is turned", async () => {
    const { bottom, restingOn } = await dropIn([TURNED_RUG], [FINISHED_X, 2, 2.8]);
    expect(bottom).toBeCloseTo(0.02, 4);
    expect(restingOn).toBe("slab-1");
  });

  it("stands it on the rug when only its edge is over it, and on the finish beside it", async () => {
    const over = await dropIn([TURNED_RUG], [2.0, 2, 3.5]);
    const beside = await dropIn([TURNED_RUG], [2.1, 2, 3.5]);
    expect(over.bottom).toBeCloseTo(0.02, 4);
    expect(beside.bottom).toBeCloseTo(0.01, 4);
  });

  it("looks at the floor it is on, not at a rug on the floor above", async () => {
    const twoFloors = (doc: Raw): void => {
      const ground = doc.subject.levels[0];
      const slab = { ...ground.slabs[0], id: "slab-2" };
      const room = { ...rooms()[0], id: "r-upstairs" };
      doc.subject.levels.push({ ...ground, id: "L2", elevation: 2.95, walls: [], rooms: [room], slabs: [slab] });
    };
    const upstairs = { ...TURNED_RUG, position: [1.5, 2.96, 3.5] };

    const below = await dropIn([upstairs], [FINISHED_X, 1.5, 3.5], twoFloors);
    const above = await dropIn([upstairs], [FINISHED_X, 5, 3.5], twoFloors);
    const beside = await dropIn([upstairs], [FINISHED_X, 5, 1.5], twoFloors);

    expect(below).toEqual({ bottom: expect.closeTo(0.01, 4) as number, restingOn: "slab-1" });
    expect(above).toEqual({ bottom: expect.closeTo(2.97, 4) as number, restingOn: "slab-2" });
    expect(beside).toEqual({ bottom: expect.closeTo(2.96, 4) as number, restingOn: "slab-2" });
  });

  it("counts what lies up to 3 cm above the slab", async () => {
    const thick = await dropIn([{ ...TURNED_RUG, height: 0.02 }], [FINISHED_X, 2, 3.5]);
    const thicker = await dropIn([{ ...TURNED_RUG, height: 0.03 }], [FINISHED_X, 2, 3.5]);
    expect(thick.bottom).toBeCloseTo(0.03, 4);
    expect(thicker.bottom).toBeCloseTo(0.01, 4);
  });

  it("leaves it on top of a table that stands on the rug", async () => {
    const { bottom, restingOn } = await dropIn([TURNED_RUG], [FINISHED_X, 3, 3.5], (doc) => {
      doc.subject.placements = [{ id: "table-01", asset: "a/table", position: [1.5, 0.02, 3.5] }];
    });
    expect(bottom).toBeCloseTo(0.77, 4);
    expect(restingOn).toBe("table-01");
  });

  it("leaves it on the lawn, also where a rug lies on it", async () => {
    const outside = { ...TURNED_RUG, position: [-12, 0, -12] };
    const { bottom, restingOn } = await dropIn([outside], [-12, 2, -12]);
    expect(bottom).toBeCloseTo(0, 4);
    expect(restingOn).toBe("terrain");
  });

  it("knows nothing of them in a world made of colliders alone", async () => {
    const doc = structuredClone(baseScene()) as unknown as Raw;
    doc.subject.levels[0].rooms = rooms();
    const house = await PhysicsWorld.fromColliders(deriveColliders(SceneDocument.parse(doc)));
    const { position } = house.dropToRest([FINISHED_X, 2, 2.5], { halfExtents: CHAIR });
    house.dispose();
    expect(position[1]).toBeCloseTo(0.4, 4);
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

describe("walking on Greenhollow", () => {
  const greenhollow = SceneDocument.parse(
    JSON.parse(readFileSync(new URL("../../../scenes/greenhollow.scene.json", import.meta.url), "utf8")),
  );
  const STEP = 1 / 60;
  const FRONT_WALL_Z = -20;
  const INSIDE_FACE_Z = FRONT_WALL_Z - 0.15;

  let house: PhysicsWorld;
  beforeAll(async () => {
    house = await PhysicsWorld.create(greenhollow);
  });
  afterAll(() => house.dispose());

  const walk = (walker: Walker, north: number, seconds: number, intent: WalkIntent = {}): void => {
    for (let t = 0; t < seconds; t += STEP) walker.move({ x: 0, z: -north * 2 * STEP }, STEP, intent);
  };

  it("goes in through the front door", () => {
    const walker = house.createWalker([0.9, 0, -18.5]);
    walk(walker, 1, 4);
    expect(walker.feet[2]).toBeLessThan(INSIDE_FACE_Z - 1);
    expect(walker.feet[1]).toBeCloseTo(0, 1);
    expect(walker.grounded).toBe(true);
    walker.dispose();
  });

  it("is stopped by a solid stretch of the front wall", () => {
    const walker = house.createWalker([0, 0, -18.5]);
    walk(walker, 1, 4);
    expect(walker.feet[2]).toBeGreaterThan(FRONT_WALL_Z + 0.15);
    expect(walker.feet[2]).toBeCloseTo(FRONT_WALL_Z + 0.15 + WALKER.radius, 1);
    walker.dispose();
  });

  it("jumps about a metre and lands back on the floor", () => {
    const walker = house.createWalker([3, 0, -22]);
    walk(walker, 0, 0.2);
    expect(walker.grounded).toBe(true);
    walker.move({ x: 0, z: 0 }, STEP, { jump: true });
    expect(walker.grounded).toBe(false);
    let apex = 0;
    for (let i = 0; i < 90; i++) {
      walker.move({ x: 0, z: 0 }, STEP);
      apex = Math.max(apex, walker.feet[1]);
    }
    expect(apex).toBeGreaterThan(0.9);
    expect(apex).toBeLessThan(1.1);
    expect(walker.feet[1]).toBeCloseTo(0, 1);
    expect(walker.grounded).toBe(true);
    walker.dispose();
  });

  it("does not jump again in the air", () => {
    const walker = house.createWalker([3, 0, -22]);
    walk(walker, 0, 0.2);
    walker.move({ x: 0, z: 0 }, STEP, { jump: true });
    let apex = 0;
    for (let i = 0; i < 90; i++) {
      walker.move({ x: 0, z: 0 }, STEP, { jump: true });
      apex = Math.max(apex, walker.feet[1]);
      if (walker.grounded) break;
    }
    expect(apex).toBeLessThan(1.1);
    walker.dispose();
  });

  it("crouches under nothing, then stands up again", () => {
    const walker = house.createWalker([3, 0, -22]);
    walk(walker, 0, 0.2, { crouch: true });
    expect(walker.crouched).toBe(true);
    expect(walker.eye[1] - walker.feet[1]).toBeCloseTo(WALKER.crouchEye, 5);
    walk(walker, 0, 0.2);
    expect(walker.crouched).toBe(false);
    expect(walker.eye[1] - walker.feet[1]).toBeCloseTo(WALKER.eye, 5);
    walker.dispose();
  });

  it("stands still on the terrain and on the floor, anywhere, without sinking", () => {
    const spots: [number, number][] = [
      [10, 10],
      [-10, -10],
      [-30, 30],
      [3, -22],
      [-3, -30],
    ];
    for (let x = -40; x <= 40; x += 13) for (let z = -40; z <= 40; z += 13) spots.push([x, z]);
    for (const [x, z] of spots) {
      const spot = house.standingSpotBelow([x, 20, z]);
      if (!spot.found) continue;
      const walker = house.createWalker(spot.feet);
      let low = spot.feet[1];
      for (let i = 0; i < 180; i++) {
        walker.move({ x: 0, z: 0 }, STEP);
        low = Math.min(low, walker.feet[1]);
      }
      expect(spot.feet[1] - low, `${x}, ${z}`).toBeLessThan(0.01);
      expect(walker.grounded, `${x}, ${z}`).toBe(true);
      walker.dispose();
    }
  });

  it("never crosses the solid stretches of the garden wall, pushed straight at them", () => {
    for (const x of [-15, -11.2, -7.4, -3.6, 0, 9, 12, 15]) {
      const walker = house.createWalker([x, 0, 3]);
      walk(walker, 1, 4);
      expect(walker.feet[2], String(x)).toBeGreaterThan(0.15 + WALKER.radius - 0.02);
      expect(walker.feet[1], String(x)).toBeCloseTo(0, 2);
      walker.dispose();
    }
  });

  it("falls to the floor from where it is placed", () => {
    const walker = house.createWalker([3, 2, -22]);
    walk(walker, 0, 1.5);
    expect(walker.feet[1]).toBeCloseTo(0, 1);
    expect(walker.grounded).toBe(true);
    walker.dispose();
  });

  describe("on the porch", () => {
    const PORCH_WEST = -9.5;
    const PORCH_NORTH = -31;
    const PORCH_SOUTH = -23;
    const BOARD_HALF = 0.04;
    const THROUGH_BOTH_GAPS = -7.65;
    const SOLID_BOARDS = -9.0;

    const stroll = (walker: Walker, east: number, south: number, seconds: number): void => {
      for (let t = 0; t < seconds; t += STEP) walker.move({ x: east * 2 * STEP, z: south * 2 * STEP }, STEP);
    };

    it("comes in through the gap in the north boards and leaves through the gap in the south ones", () => {
      const walker = house.createWalker([THROUGH_BOTH_GAPS, 0, -33]);
      stroll(walker, 0, 1, 3);
      expect(walker.feet[2]).toBeGreaterThan(PORCH_NORTH + 1);
      expect(walker.feet[2]).toBeLessThan(PORCH_SOUTH - 1);
      expect(walker.feet[1]).toBeCloseTo(0, 1);
      stroll(walker, 0, 1, 3);
      expect(walker.feet[2]).toBeGreaterThan(PORCH_SOUTH + 1);
      expect(walker.feet[0]).toBeCloseTo(THROUGH_BOTH_GAPS, 2);
      walker.dispose();
    });

    it.each([
      { side: "west", east: -1, south: 0, axis: 0, stopsAt: PORCH_WEST + WALKER.radius + BOARD_HALF },
      { side: "north", east: 0, south: -1, axis: 2, stopsAt: PORCH_NORTH + WALKER.radius + BOARD_HALF },
      { side: "south", east: 0, south: 1, axis: 2, stopsAt: PORCH_SOUTH - WALKER.radius - BOARD_HALF },
    ])("is stopped by the $side boards, walked into from the deck", ({ east, south, axis, stopsAt }) => {
      const walker = house.createWalker([SOLID_BOARDS, 0, -27.8]);
      stroll(walker, east, south, 3);
      expect(walker.feet[axis]).toBeCloseTo(stopsAt, 1);
      walker.dispose();
    });
  });
});

describe("crouching under a low ceiling", () => {
  const floor: CuboidCollider = {
    id: "floor",
    source: "slab",
    entity: "floor",
    halfExtents: [10, 0.5, 10],
    position: [0, -0.5, 0],
    rotationY: 0,
  };
  const beam: CuboidCollider = {
    id: "beam",
    source: "wall",
    entity: "beam",
    halfExtents: [1, 0.2, 1],
    position: [3, 1.5, 0],
    rotationY: 0,
  };

  it("stays down under the beam and stands once out from under it", async () => {
    const world = await PhysicsWorld.fromColliders([floor, beam]);
    const walker = world.createWalker([0, 0, 0]);
    const STEP = 1 / 60;
    walker.move({ x: 0, z: 0 }, STEP, { crouch: true });
    for (let t = 0; t < 1.5; t += STEP) walker.move({ x: 2 * STEP, z: 0 }, STEP, { crouch: true });
    expect(walker.feet[0]).toBeGreaterThan(2.5);
    expect(walker.crouched).toBe(true);
    walker.move({ x: 0, z: 0 }, STEP);
    expect(walker.crouched).toBe(true);
    for (let t = 0; t < 2; t += STEP) walker.move({ x: 2 * STEP, z: 0 }, STEP);
    expect(walker.feet[0]).toBeGreaterThan(4.3);
    expect(walker.crouched).toBe(false);
    world.dispose();
  });

  it("cannot walk under the beam standing", async () => {
    const world = await PhysicsWorld.fromColliders([floor, beam]);
    const walker = world.createWalker([0, 0, 0]);
    const STEP = 1 / 60;
    for (let t = 0; t < 1.5; t += STEP) walker.move({ x: 2 * STEP, z: 0 }, STEP);
    expect(walker.feet[0]).toBeLessThan(2 - WALKER.radius + 0.05);
    world.dispose();
  });
});

describe("steps and drops", () => {
  const box = (id: string, top: number, minX: number, maxX: number): CuboidCollider => ({
    id,
    source: "slab",
    entity: id,
    halfExtents: [(maxX - minX) / 2, 0.5, 5],
    position: [(minX + maxX) / 2, top - 0.5, 0],
    rotationY: 0,
  });
  const STEP = 1 / 60;
  const east = async (top: number, seconds = 2) => {
    const world = await PhysicsWorld.fromColliders([box("floor", 0, -5, 1), box("next", top, 1, 6)]);
    const walker = world.createWalker([0, 0, 0]);
    for (let t = 0; t < seconds; t += STEP) walker.move({ x: 2 * STEP, z: 0 }, STEP);
    const result = { feet: walker.feet, grounded: walker.grounded };
    world.dispose();
    return result;
  };

  it("climbs a 0.2 m step", async () => {
    const { feet, grounded } = await east(0.2);
    expect(feet[0]).toBeGreaterThan(3);
    expect(feet[1]).toBeCloseTo(0.2, 3);
    expect(grounded).toBe(true);
  });

  it("is stopped by a 0.5 m one", async () => {
    const { feet } = await east(0.5);
    expect(feet[0]).toBeLessThan(1 - WALKER.radius + 0.02);
    expect(feet[1]).toBeCloseTo(0, 3);
  });

  it("keeps to the ground down a 0.2 m drop", async () => {
    const world = await PhysicsWorld.fromColliders([box("floor", 0.2, -5, 1), box("next", 0, 1, 6)]);
    const walker = world.createWalker([0, 0.2, 0]);
    let airborne = false;
    for (let t = 0; t < 2; t += STEP) {
      walker.move({ x: 2 * STEP, z: 0 }, STEP);
      if (!walker.grounded) airborne = true;
    }
    expect(airborne).toBe(false);
    expect(walker.feet[1]).toBeCloseTo(0, 3);
    world.dispose();
  });

  it("falls down a 1 m drop and lands", async () => {
    const world = await PhysicsWorld.fromColliders([box("floor", 1, -5, 1), box("next", 0, 1, 6)]);
    const walker = world.createWalker([0, 1, 0]);
    let airborne = false;
    for (let t = 0; t < 2; t += STEP) {
      walker.move({ x: 2 * STEP, z: 0 }, STEP);
      if (!walker.grounded) airborne = true;
    }
    expect(airborne).toBe(true);
    expect(walker.grounded).toBe(true);
    expect(walker.feet[1]).toBeCloseTo(0, 3);
    world.dispose();
  });

  it("lands from a fall at full speed in one long frame, not through the floor", async () => {
    const world = await PhysicsWorld.fromColliders([box("floor", 0, -5, 5)]);
    const walker = world.createWalker([0, 30, 0]);
    for (let i = 0; i < 40; i++) walker.move({ x: 0, z: 0 }, 0.1);
    expect(walker.feet[1]).toBeCloseTo(0, 3);
    expect(walker.grounded).toBe(true);
    world.dispose();
  });
});

describe("where G puts the walker", () => {
  let world: PhysicsWorld;
  beforeAll(async () => {
    world = await PhysicsWorld.create(baseScene());
  });
  afterAll(() => world.dispose());

  it("stands on the surface below the camera", () => {
    expect(world.standingSpotBelow([3, 6, 2.5])).toEqual({ found: true, feet: [3, 0, 2.5] });
  });

  it("stands on the terrain from high above it", () => {
    const spot = world.standingSpotBelow([-10, 120, -10]);
    expect(spot.found).toBe(true);
    if (spot.found) expect(spot.feet[1]).toBeCloseTo(0, 5);
  });

  it("refuses a camera inside a wall", () => {
    expect(world.standingSpotBelow([1, 1.2, 0])).toEqual({ found: false, reason: "inside" });
  });

  it("refuses a camera above nothing, past the edge of the site", () => {
    expect(world.standingSpotBelow([100, 5, 100])).toEqual({ found: false, reason: "nothing below" });
  });

  it("refuses a spot with no room to stand", async () => {
    const low = await PhysicsWorld.fromColliders([
      { id: "floor", source: "slab", entity: "floor", halfExtents: [5, 0.5, 5], position: [0, -0.5, 0], rotationY: 0 },
      { id: "shelf", source: "wall", entity: "shelf", halfExtents: [1, 0.05, 1], position: [0, 1.2, 0], rotationY: 0 },
    ]);
    expect(low.standingSpotBelow([0, 1, 0])).toEqual({ found: false, reason: "no room" });
    low.dispose();
  });
});

describe("a walker in the world", () => {
  it("is not something a dropped box lands on, or an overlap", async () => {
    const world = await PhysicsWorld.create(baseScene());
    const walker = world.createWalker([3, 0, 2.5]);
    const result = world.dropToRest([3, 4, 2.5], { halfExtents: CHAIR });
    expect(result.restingOn).toBe("slab-1");
    expect(result.position[1]).toBeCloseTo(CHAIR[1], 3);
    expect(world.overlaps([3, 1, 2.5], [0.1, 0.1, 0.1])).toBe(false);
    walker.dispose();
    world.dispose();
  });

  it("is retired with its world, and keeps its last place", async () => {
    const world = await PhysicsWorld.create(baseScene());
    const walker = world.createWalker([3, 0, 2.5]);
    world.dispose();
    expect(walker.disposed).toBe(true);
    expect(walker.move({ x: 1, z: 0 }, 0.1).translation).toEqual([0, 0, 0]);
    expect(walker.feet).toEqual([3, 0, 2.5]);
    walker.dispose();
  });

  it("can be disposed twice, as a cache and its owner both may", async () => {
    const world = await PhysicsWorld.create(baseScene());
    world.createWalker([3, 0, 2.5]);
    world.dispose();
    expect(() => world.dispose()).not.toThrow();
  });
});
