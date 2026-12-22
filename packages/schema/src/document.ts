import { z } from "zod";
import { AssetId, Id, MaterialId } from "./ids.js";

export const MAX_COORDINATE = 100_000;

const Coordinate = z.number().finite().min(-MAX_COORDINATE).max(MAX_COORDINATE);

export const PlanSchema = z.tuple([Coordinate, Coordinate]);
export const WorldSchema = z.tuple([Coordinate, Coordinate, Coordinate]);
export const PolygonSchema = PlanSchema.array().min(3);

const Meters = z.number().finite();
const PositiveMeters = z.number().finite().positive();
const PositiveMetersOrUndefined = z.number().finite().positive().optional();
const PositiveSeconds = z.number().finite().positive();
const Degrees = z.number().finite();
const TILT_RANGE = "tilt: -90 to 90 degrees";

export const Material = z.strictObject({
  label: z.string().min(1),
  source: z.enum(["polyhaven", "ambientcg", "procedural"]),
  slug: z
    .string()
    .regex(/^[A-Za-z0-9][A-Za-z0-9_.-]*$/, "source slug: letters, digits, `_`, `.`, `-`")
    .max(128)
    .optional(),
  baseColor: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .optional(),
  roughness: z.number().min(0).max(1).optional(),
  metalness: z.number().min(0).max(1).optional(),
  textureScale: PositiveMetersOrUndefined,
  textureRotation: z.literal([0, 90, 180, 270], "texture rotation: 0, 90, 180 or 270 degrees").optional(),
});

export const Opening = z.strictObject({
  id: Id,
  kind: z.enum(["window", "door"]),
  offset: PositiveMeters,
  width: PositiveMeters,
  height: PositiveMeters,
  sill: Meters.min(0).default(0),
  material: MaterialId.optional(),
});

export const Wall = z.strictObject({
  id: Id,
  start: PlanSchema,
  end: PlanSchema,
  height: PositiveMeters.optional(),
  thickness: PositiveMeters.default(0.24),
  material: MaterialId,
  openings: Opening.array().default([]),
});

export const Slab = z.strictObject({
  id: Id,
  polygon: PolygonSchema,
  thickness: PositiveMeters.default(0.25),
  material: MaterialId,
});

export const Room = z.strictObject({
  id: Id,
  name: z.string().min(1),
  use: z.enum(["living", "bed", "kitchen", "bath", "hall", "store", "utility"]),
  polygon: PolygonSchema,
  floor: MaterialId.optional(),
});

export const Level = z.strictObject({
  id: Id,
  name: z.string().min(1),
  elevation: Meters,
  height: PositiveMeters,
  walls: Wall.array().default([]),
  slabs: Slab.array().default([]),
  rooms: Room.array().default([]),
});

export const Roof = z.strictObject({
  id: Id,
  kind: z.enum(["gable", "hip", "flat", "shed"]),
  footprint: PolygonSchema,
  baseElevation: Meters,
  pitch: Degrees.min(0).max(85).default(30),
  overhang: Meters.min(0).default(0.4),
  ridgeBearing: Degrees.optional(),
  fall: Degrees.optional(),
  material: MaterialId,
});

export const Placement = z.strictObject({
  id: Id,
  asset: AssetId,
  position: WorldSchema,
  rotationY: Degrees.default(0),
  rotationX: Degrees.min(-90, TILT_RANGE).max(90, TILT_RANGE).optional(),
  scale: z.number().finite().positive().default(1),
});

export const Run = z.strictObject({
  id: Id,
  kind: z.enum(["hedge", "fence", "colonnade", "pergola", "veranda"]),
  path: PlanSchema.array().min(2),
  width: PositiveMeters,
  height: PositiveMeters,
  spacing: PositiveMeters.default(3),
  material: MaterialId,
  climber: MaterialId.optional(),
});

export const FIXTURE_KINDS = [
  "base-units",
  "wall-units",
  "tall-unit",
  "wardrobe",
  "bed",
  "bath",
  "shower",
  "wc",
  "basin",
  "rug",
] as const;

export type FixtureKind = (typeof FIXTURE_KINDS)[number];

export interface FixtureSize {
  width: number;
  depth: number;
  height: number;
}

export const FIXTURE_SIZES: Readonly<Record<FixtureKind, Readonly<FixtureSize>>> = {
  "base-units": { width: 0.6, depth: 0.6, height: 0.9 },
  "wall-units": { width: 0.6, depth: 0.35, height: 0.7 },
  "tall-unit": { width: 0.6, depth: 0.6, height: 2.2 },
  wardrobe: { width: 1.2, depth: 0.6, height: 2.3 },
  bed: { width: 1.6, depth: 2.05, height: 0.5 },
  bath: { width: 1.7, depth: 0.75, height: 0.55 },
  shower: { width: 0.9, depth: 0.9, height: 2 },
  wc: { width: 0.38, depth: 0.65, height: 0.8 },
  basin: { width: 0.6, depth: 0.46, height: 0.85 },
  rug: { width: 2, depth: 1.4, height: 0.01 },
};

export const FIXTURE_FINISH: Readonly<Partial<Record<FixtureKind, string>>> = {
  "base-units": "the worktop",
  bed: "the duvet",
  shower: "the glass",
  basin: "the cabinet",
};

export const FIXTURE_SIZE_MIN = 0.01;
export const FIXTURE_SIZE_MAX = 6;

const FixtureMeters = z
  .number()
  .finite()
  .min(FIXTURE_SIZE_MIN, "fixture size: 0.01 to 6 m")
  .max(FIXTURE_SIZE_MAX, "fixture size: 0.01 to 6 m");

const fixtureOf = <K extends FixtureKind>(kind: K) =>
  z.strictObject({
    id: Id,
    kind: z.literal(kind),
    position: WorldSchema,
    rotationY: Degrees.default(0),
    width: FixtureMeters.default(FIXTURE_SIZES[kind].width),
    depth: FixtureMeters.default(FIXTURE_SIZES[kind].depth),
    height: FixtureMeters.default(FIXTURE_SIZES[kind].height),
    material: MaterialId,
    finish: MaterialId.optional(),
  });

export const Fixture = z.discriminatedUnion("kind", [
  fixtureOf("base-units"),
  fixtureOf("wall-units"),
  fixtureOf("tall-unit"),
  fixtureOf("wardrobe"),
  fixtureOf("bed"),
  fixtureOf("bath"),
  fixtureOf("shower"),
  fixtureOf("wc"),
  fixtureOf("basin"),
  fixtureOf("rug"),
]);

export const Subject = z.strictObject({
  levels: Level.array().default([]),
  roofs: Roof.array().default([]),
  placements: Placement.array().default([]),
  runs: Run.array().default([]),
  fixtures: Fixture.array().optional(),
});

export const ScatterField = z.strictObject({
  id: Id,
  assets: AssetId.array().min(1),
  area: PolygonSchema,
  density: z.number().finite().positive().max(1_000),
  seed: z.number().int().nonnegative().default(0),
  material: MaterialId.optional(),
  scaleRange: z.tuple([z.number().positive(), z.number().positive()]).default([0.85, 1.15]),
  arrangement: z.enum(["random", "rows"]).default("random"),
  rowSpacing: z.tuple([PositiveMeters.min(0.1), PositiveMeters.min(0.1)]).default([6, 6]),
  height: PositiveMeters.default(6),
  exclude: PolygonSchema.array().default([]),
});

export const BuildingMass = z.strictObject({
  id: Id,
  footprint: PolygonSchema,
  height: PositiveMeters,
  roofKind: z.enum(["gable", "hip", "flat"]).default("gable"),
  pitch: Degrees.min(0).max(85).default(30),
  ridgeBearing: Degrees.optional(),
  material: MaterialId,
});

export const RoadNetwork = z.strictObject({
  id: Id,
  path: PlanSchema.array().min(2),
  width: PositiveMeters,
  material: MaterialId,
});

export const Paving = z.strictObject({
  id: Id,
  polygon: PolygonSchema,
  material: MaterialId,
  thickness: PositiveMeters.max(0.5).default(0.04),
});

export const Context = z.strictObject({
  paving: Paving.array().default([]),
  scatter: ScatterField.array().default([]),
  masses: BuildingMass.array().default([]),
  roads: RoadNetwork.array().default([]),
});

export const Terrain = z.strictObject({
  kind: z.enum(["flat", "heightfield"]),
  size: z.tuple([PositiveMeters, PositiveMeters]).default([120, 120]),
  material: MaterialId,
  heights: z.number().array().optional(),
});

const isTimeZone = (timeZone: string): boolean => {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
};

const TimeZone = z
  .string()
  .min(1)
  .refine(isTimeZone, {
    error: (issue) => `unknown time zone "${String(issue.input)}", expected a name like "Europe/Bucharest"`,
  });

export const Site = z.strictObject({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  timezone: TimeZone,
  northOffset: Degrees.default(0),
  terrain: Terrain,
});

export const SolarTime = z.strictObject({
  date: z.iso.date(),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "expected HH:MM"),
  hdri: z.string().max(128).optional(),
});

export const Easing = z.enum(["linear", "in", "out", "inOut"]);

export const Keyframe = z.strictObject({
  at: z.number().finite().nonnegative(),
  value: z.number().finite(),
  easing: Easing.default("inOut"),
});

export const Track = z.strictObject({
  id: Id,
  target: z.enum(["solar.minutes"]),
  keyframes: Keyframe.array().min(2),
});

export const Animation = z.strictObject({
  duration: PositiveSeconds,
  loop: z.boolean().default(false),
  tracks: Track.array().default([]),
});

export const Shot = z.strictObject({
  id: Id,
  name: z.string().min(1),
  camera: z.strictObject({
    position: WorldSchema,
    target: WorldSchema,
    focalLength: z.number().positive().default(35),
  }),
  solar: SolarTime.optional(),
  render: z
    .strictObject({
      width: z.number().int().positive().max(8192).default(1920),
      height: z.number().int().positive().max(8192).default(1080),
      samples: z.number().int().positive().max(20000).default(2000),
    })
    .default({ width: 1920, height: 1080, samples: 2000 }),
});

export const SCHEMA_VERSION = 1;

export const SceneDocument = z.strictObject({
  schemaVersion: z.literal(SCHEMA_VERSION),
  id: Id,
  title: z.string().min(1),
  site: Site,
  solar: SolarTime,
  materials: z.record(MaterialId, Material),
  subject: Subject.prefault({}),
  context: Context.prefault({}),
  shots: Shot.array().default([]),
  animation: Animation.optional(),
});

export type Material = z.infer<typeof Material>;
export type Opening = z.infer<typeof Opening>;
export type Wall = z.infer<typeof Wall>;
export type Slab = z.infer<typeof Slab>;
export type Level = z.infer<typeof Level>;
export type Roof = z.infer<typeof Roof>;
export type Placement = z.infer<typeof Placement>;
export type Fixture = z.infer<typeof Fixture>;
export type FixtureInput = z.input<typeof Fixture>;
export type Subject = z.infer<typeof Subject>;
export type ScatterField = z.infer<typeof ScatterField>;
export type BuildingMass = z.infer<typeof BuildingMass>;
export type RoadNetwork = z.infer<typeof RoadNetwork>;
export type Context = z.infer<typeof Context>;
export type Terrain = z.infer<typeof Terrain>;
export type Site = z.infer<typeof Site>;
export type SolarTime = z.infer<typeof SolarTime>;
export type Shot = z.infer<typeof Shot>;
export type Run = z.infer<typeof Run>;
export type Keyframe = z.infer<typeof Keyframe>;
export type Paving = z.infer<typeof Paving>;
export type Room = z.infer<typeof Room>;
export type Track = z.infer<typeof Track>;
export type Animation = z.infer<typeof Animation>;
export type Easing = z.infer<typeof Easing>;
export type SceneDocument = z.infer<typeof SceneDocument>;
export type SceneDocumentInput = z.input<typeof SceneDocument>;
