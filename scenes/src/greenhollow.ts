import {
  doorOpening,
  rect,
  type SceneDocumentInput,
  type WallSpec,
  wallsFromFootprint,
  windowOpening,
  withOpenings,
} from "@solstice/schema";

const PLOT_HALF_WIDTH = 16;
const PLOT_DEPTH = 62;

const HOUSE_EAVE = 3.0;
const GARAGE_EAVE = 2.8;
const GREENHOUSE_EAVE = 2.6;
const PORCH_EAVE = 2.7;

const HOUSE = rect(-5.5, -32, 11, 12);

const SPINE_W = -0.6;
const SPINE_E = 1.2;
const BED_1_2 = -23.9;
const WET = -24.3;
const DAY = -27.4;
const BED_3_W = 2.0;
const LARDER = -26.2;
const PORCH = rect(-9.5, -31, 4, 8);
const GARAGE = rect(7, -27, 7, 7);
const GREENHOUSE = rect(-10, -42, 5, 6);

let houseWalls = wallsFromFootprint(HOUSE, { material: "plaster-lime", thickness: 0.3 });

houseWalls = withOpenings(houseWalls, "W-01", [
  windowOpening("w-f1", 0.65, 1.5, 1.45, 0.85),
  windowOpening("w-f2", 3.15, 1.5, 1.45, 0.85),
  doorOpening("d-front", 6.1, 1.2, 2.3),
  windowOpening("w-f3", 8.65, 1.2, 1.45, 0.85),
]);

houseWalls = withOpenings(houseWalls, "W-02", [
  windowOpening("w-e1", 1.9, 1.6, 1.3, 0.95),
  windowOpening("w-e2", 5.0, 0.7, 0.6, 1.75),
  windowOpening("w-e3", 8.6, 1.3, 1.45, 0.85),
]);

houseWalls = withOpenings(houseWalls, "W-03", [
  windowOpening("w-g1", 1.25, 1.3, 1.45, 0.85),
  windowOpening("w-g2", 3.7, 2.4, 1.9, 0.55),
  doorOpening("d-garden", 6.4, 1.4, 2.3),
  windowOpening("w-g3", 8.1, 2.4, 1.9, 0.55),
]);

houseWalls = withOpenings(houseWalls, "W-04", [
  doorOpening("d-porch", 1.8, 1.1, 2.3),
  windowOpening("w-p1", 5.6, 1.2, 1.3, 0.95),
  windowOpening("w-p2", 9.1, 1.2, 1.3, 0.95),
]);

const INTERNAL = { material: "plaster-lime", thickness: 0.12, height: HOUSE_EAVE } as const;
const partition = (
  id: string,
  start: [number, number],
  end: [number, number],
  openings: WallSpec["openings"] = [],
): WallSpec => ({ id, start, end, ...INTERNAL, openings });

const houseInternals: WallSpec[] = [
  partition(
    "P-hall-w",
    [SPINE_W, -20.3],
    [SPINE_W, DAY],
    [doorOpening("d-bed1", 1.6, 0.9, 2.1), doorOpening("d-bed2", 5.2, 0.9, 2.1)],
  ),
  partition(
    "P-hall-e",
    [SPINE_E, -20.3],
    [SPINE_E, DAY],
    [
      doorOpening("d-kitchen", 1.3, 0.9, 2.1),
      doorOpening("d-bath", 4.3, 0.8, 2.1),
      doorOpening("d-larder", 6.1, 0.7, 2.1),
    ],
  ),
  partition("P-bed-1-2", [-5.2, BED_1_2], [SPINE_W, BED_1_2]),
  partition("P-wet", [SPINE_E, WET], [5.2, WET]),
  partition("P-larder", [SPINE_E, LARDER], [5.2, LARDER]),
  partition("P-day-w", [-5.2, DAY], [SPINE_W, DAY]),
  partition("P-day-hall", [SPINE_W, DAY], [SPINE_E, DAY], [doorOpening("d-living", 0.3, 1.2, 2.3)]),
  partition("P-day-e", [SPINE_E, DAY], [5.2, DAY]),
  partition("P-bed3", [BED_3_W, DAY], [BED_3_W, -31.85], [doorOpening("d-bed3", 0.6, 0.9, 2.1)]),
  {
    id: "P-chimney",
    start: [-3.6, DAY],
    end: [-2.2, DAY],
    material: "plaster-lime",
    thickness: 0.7,
    height: 8.4,
    openings: [],
  },
];
houseWalls = [...houseWalls, ...houseInternals];

let garageWalls = wallsFromFootprint(GARAGE, {
  prefix: "G",
  material: "plaster-lime",
  thickness: 0.25,
  height: GARAGE_EAVE,
});
garageWalls = withOpenings(garageWalls, "G-01", [doorOpening("d-garage", 1.4, 4.2, 2.4)]);

let greenhouseWalls = wallsFromFootprint(GREENHOUSE, {
  prefix: "H",
  material: "glass-house",
  thickness: 0.08,
  height: GREENHOUSE_EAVE,
});
greenhouseWalls = withOpenings(greenhouseWalls, "H-01", [doorOpening("d-glass", 1.9, 1.1, 2.0)]);

const WICKET_X = 1.2;
const CARRIAGE_X = 6.0;

const boundaryWall: WallSpec = {
  id: "B-01",
  start: [-PLOT_HALF_WIDTH, 0],
  end: [PLOT_HALF_WIDTH, 0],
  material: "concrete-wall",
  thickness: 0.3,
  height: 1.8,
  openings: [
    {
      id: "wicket",
      kind: "door",
      offset: PLOT_HALF_WIDTH + WICKET_X - 0.65,
      width: 1.3,
      height: 1.8,
      sill: 0,
      material: "steel-dark",
    },
    {
      id: "gate",
      kind: "door",
      offset: PLOT_HALF_WIDTH + CARRIAGE_X - 1.9,
      width: 3.8,
      height: 1.8,
      sill: 0,
      material: "steel-dark",
    },
  ],
};

const EXT = 0.15;
const PART = 0.06;

const IN_W = -5.5 + EXT;
const IN_E = 5.5 - EXT;
const IN_S = -20 - EXT;
const IN_N = -32 + EXT;

const room = (
  id: string,
  name: string,
  use: "living" | "bed" | "kitchen" | "bath" | "hall" | "store" | "utility",
  west: number,
  south: number,
  east: number,
  north: number,
) => ({ id, name, use, polygon: rect(west, north, east - west, south - north) as [number, number][] });

const houseRooms = [
  room("r-hall", "Hall", "hall", SPINE_W + PART, IN_S, SPINE_E - PART, DAY + PART),

  room("r-bed-1", "Bedroom 1", "bed", IN_W, IN_S, SPINE_W - PART, BED_1_2 + PART),
  room("r-bed-2", "Bedroom 2", "bed", IN_W, BED_1_2 - PART, SPINE_W - PART, DAY + PART),

  room("r-kitchen", "Kitchen", "kitchen", SPINE_E + PART, IN_S, IN_E, WET + PART),
  room("r-bath", "Bathroom", "bath", SPINE_E + PART, WET - PART, IN_E, LARDER + PART),
  room("r-larder", "Larder", "store", SPINE_E + PART, LARDER - PART, IN_E, DAY + PART),

  {
    id: "r-living",
    name: "Living Room",
    use: "living" as const,
    polygon: [
      [IN_W, DAY - PART],
      [-3.6 - 0.05, DAY - PART],
      [-3.6 - 0.05, DAY - 0.35],
      [-2.2 + 0.05, DAY - 0.35],
      [-2.2 + 0.05, DAY - PART],
      [BED_3_W - PART, DAY - PART],
      [BED_3_W - PART, IN_N],
      [IN_W, IN_N],
    ] as [number, number][],
  },

  room("r-bed-3", "Bedroom 3", "bed", BED_3_W + PART, DAY - PART, IN_E, IN_N),
];

const COURT_W = -0.8;
const COURT_E = 3.2;
const DRIVE_W = 3.0;

const between = (x1: number, z1: number, x2: number, z2: number): [number, number][] =>
  rect(Math.min(x1, x2), Math.min(z1, z2), Math.abs(x2 - x1), Math.abs(z2 - z1));

const paving: { id: string; polygon: [number, number][]; material: string }[] = [
  { id: "pave-court", polygon: between(COURT_W, -0.6, COURT_E, -20), material: "brick-paving" },

  {
    id: "pave-wicket",
    polygon: between(WICKET_X - 0.9, 1.2, WICKET_X + 0.9, -0.6),
    material: "brick-paving",
  },

  { id: "pave-garage-apron", polygon: between(7.4, -15.0, 14.0, -20.0), material: "brick-paving" },

  { id: "pave-link", polygon: between(COURT_E, -16.4, 7.4, -17.5), material: "brick-paving" },

  { id: "pave-porch", polygon: between(-10.2, -22.6, -5.5, -31.4), material: "brick-paving" },
  {
    id: "pave-garden-path",
    polygon: between(-8.3, -31.4, -7.2, -36.0),
    material: "brick-paving",
  },
  { id: "pave-glass-apron", polygon: between(-8.6, -35.2, -6.5, -36.2), material: "brick-paving" },

  { id: "pave-kitchen-path", polygon: between(-5.4, -33.6, -4.3, -41.0), material: "brick-paving" },
];

const PAVED: [number, number][][] = paving.map((p) => p.polygon);

const keepOff = (...own: [number, number][][]): [number, number][][] => [...PAVED, ...own];

const greenhollow: SceneDocumentInput = {
  schemaVersion: 1,
  id: "greenhollow",
  title: "Greenhollow",

  site: {
    latitude: 45.7489,
    longitude: 21.2087,
    timezone: "Europe/Bucharest",
    northOffset: 40,
    terrain: { kind: "flat", size: [280, 280], material: "grass-lawn" },
  },

  solar: { date: "2026-09-12", time: "17:20", hdri: "kloppenheim_06" },

  materials: {
    "plaster-lime": {
      label: "Lime Plaster",
      source: "polyhaven",
      slug: "clay_plaster",
      baseColor: "#E9E1D3",
      textureScale: 2.4,
      roughness: 0.84,
    },
    "roof-clay-tile": {
      label: "Clay Roof Tile",
      source: "polyhaven",
      slug: "roof_tiles_14",
      baseColor: "#9C5540",
      textureScale: 1.6,
      roughness: 0.66,
    },
    "roof-zinc": {
      label: "Standing-seam Zinc",
      source: "procedural",
      baseColor: "#6E7378",
      roughness: 0.42,
      metalness: 0.8,
    },
    "slab-concrete": {
      label: "Board-formed Concrete",
      source: "ambientcg",
      slug: "Concrete034",
      baseColor: "#B9B5AD",
      textureScale: 3.0,
      roughness: 0.9,
    },
    "concrete-wall": {
      label: "Cast Concrete",
      source: "ambientcg",
      slug: "Concrete034",
      baseColor: "#C2BDB3",
      textureScale: 3.0,
      roughness: 0.88,
    },
    "steel-dark": {
      label: "Dark Steel",
      source: "procedural",
      baseColor: "#3A3D42",
      roughness: 0.35,
      metalness: 0.95,
    },
    "glass-house": {
      label: "Greenhouse Glazing",
      source: "procedural",
      baseColor: "#CFE0DA",
      roughness: 0.08,
      metalness: 0.1,
    },
    "grass-lawn": {
      label: "Leafy Grass",
      source: "polyhaven",
      slug: "leafy_grass",
      baseColor: "#5C7B43",
      textureScale: 4.0,
      roughness: 1,
    },
    "brick-paving": {
      label: "Clay Paver, Herringbone",
      source: "ambientcg",
      slug: "PavingStones137",
      baseColor: "#9E6A55",
      textureScale: 2.2,
      roughness: 0.9,
    },
    "gravel-alley": {
      label: "Gravel",
      source: "ambientcg",
      slug: "Gravel023",
      baseColor: "#A79D8D",
      textureScale: 2.0,
      roughness: 0.96,
    },
    "asphalt-road": {
      label: "Worn Asphalt",
      source: "ambientcg",
      slug: "Asphalt026A",
      baseColor: "#47474A",
      textureScale: 4.0,
      roughness: 0.95,
    },
    "hedge-green": {
      label: "Clipped Hedge",
      source: "procedural",
      baseColor: "#3F5A32",
      roughness: 1,
    },
    "rose-green": {
      label: "Rose Bush",
      source: "procedural",
      baseColor: "#5A7A3E",
      roughness: 1,
    },
    "orchard-green": {
      label: "Fruit Tree",
      source: "procedural",
      baseColor: "#4A6B38",
      roughness: 1,
    },
    "vegetable-green": {
      label: "Vegetable Bed",
      source: "procedural",
      baseColor: "#6B7F3C",
      roughness: 1,
    },
    "vine-green": {
      label: "Grapevine",
      source: "procedural",
      baseColor: "#4E6B33",
      roughness: 0.95,
    },
    "water-pond": {
      label: "Still Water",
      source: "procedural",
      baseColor: "#2C4A52",
      roughness: 0.04,
      metalness: 0.1,
    },
    "render-neighbour": {
      label: "Neutral Render",
      source: "procedural",
      baseColor: "#C9C3B6",
      roughness: 0.85,
    },
  },

  subject: {
    levels: [
      {
        id: "ground",
        name: "Ground",
        elevation: 0,
        height: HOUSE_EAVE,
        walls: [...houseWalls, ...garageWalls, ...greenhouseWalls, boundaryWall],
        rooms: houseRooms,
        slabs: [
          { id: "slab-house", polygon: HOUSE, thickness: 0.3, material: "slab-concrete" },
          { id: "slab-porch", polygon: PORCH, thickness: 0.2, material: "slab-concrete" },
          { id: "slab-garage", polygon: GARAGE, thickness: 0.25, material: "slab-concrete" },
          { id: "slab-greenhouse", polygon: GREENHOUSE, thickness: 0.15, material: "slab-concrete" },
          {
            id: "pond",
            polygon: [
              [4.2, -35.4],
              [7.4, -34.8],
              [9.8, -36.6],
              [10.1, -39.4],
              [8.0, -41.2],
              [5.1, -40.6],
              [3.8, -38.2],
            ],
            thickness: 0.12,
            material: "water-pond",
          },
        ],
      },
    ],

    roofs: [
      {
        id: "roof-house",
        kind: "gable",
        footprint: rect(-6.0, -32.5, 12, 13),
        baseElevation: HOUSE_EAVE,
        pitch: 38,
        overhang: 0.5,
        ridgeBearing: 0,
        material: "roof-clay-tile",
      },
      {
        id: "roof-porch",
        kind: "flat",
        footprint: rect(-9.9, -31.4, 4.6, 8.8),
        baseElevation: PORCH_EAVE,
        pitch: 0,
        overhang: 0.3,
        material: "roof-zinc",
      },
      {
        id: "roof-garage",
        kind: "gable",
        footprint: rect(6.6, -27.4, 7.8, 7.8),
        baseElevation: GARAGE_EAVE,
        pitch: 30,
        overhang: 0.4,
        ridgeBearing: 90,
        material: "roof-clay-tile",
      },
      {
        id: "roof-greenhouse",
        kind: "gable",
        footprint: rect(-10.3, -42.3, 5.6, 6.6),
        baseElevation: GREENHOUSE_EAVE,
        pitch: 26,
        overhang: 0.3,
        ridgeBearing: 0,
        material: "glass-house",
      },
    ],

    runs: [
      {
        id: "pergola-vine",
        kind: "pergola",
        path: [
          [1.2, -2],
          [1.2, -19.4],
        ],
        width: 3.6,
        height: 2.6,
        spacing: 2.4,
        material: "steel-dark",
        climber: "vine-green",
      },
      {
        id: "porch-posts",
        kind: "colonnade",
        path: [
          [-9.5, -23],
          [-9.5, -31],
          [-5.5, -31],
        ],
        width: 0.3,
        height: PORCH_EAVE,
        spacing: 2.6,
        material: "steel-dark",
      },
      {
        id: "hedge-west",
        kind: "hedge",
        path: [
          [-PLOT_HALF_WIDTH, -0.4],
          [-PLOT_HALF_WIDTH, -PLOT_DEPTH],
        ],
        width: 0.9,
        height: 1.7,
        material: "hedge-green",
      },
      {
        id: "hedge-east",
        kind: "hedge",
        path: [
          [PLOT_HALF_WIDTH, -0.4],
          [PLOT_HALF_WIDTH, -PLOT_DEPTH],
        ],
        width: 0.9,
        height: 1.7,
        material: "hedge-green",
      },
    ],

    placements: [
      { id: "chair-hearth-w", asset: "polyhaven/ArmChair_01", position: [-4.35, 0, -29.5], rotationY: 28 },
      { id: "chair-hearth-e", asset: "polyhaven/ArmChair_01", position: [-1.45, 0, -29.5], rotationY: -28 },
      { id: "table-hearth", asset: "polyhaven/CoffeeTable_01", position: [-2.9, 0, -29.1], rotationY: 180 },
      { id: "bench-vine", asset: "polyhaven/painted_wooden_bench", position: [0, 0.5, -12.0], rotationY: 90 },
      {
        id: "table-garden",
        asset: "polyhaven/outdoor_table_chair_set_01",
        position: [2.4, 0.7, -33.8],
        rotationY: 165,
      },
    ],
  },

  context: {
    scatter: [
      {
        id: "roses-west",
        assets: ["polyhaven/shrub_01", "polyhaven/shrub_02", "polyhaven/shrub_03"],
        area: rect(-4.2, -21, 1.8, 19),
        density: 26,
        seed: 11,
        height: 0.9,
        scaleRange: [0.85, 1.2],
        material: "rose-green",
        exclude: keepOff(),
      },
      {
        id: "roses-east",
        assets: ["polyhaven/shrub_02", "polyhaven/shrub_03", "polyhaven/shrub_04"],
        area: rect(3.4, -16, 1.0, 14),
        density: 26,
        seed: 12,
        height: 0.9,
        scaleRange: [0.85, 1.2],
        material: "rose-green",
        exclude: keepOff(),
      },
      {
        id: "kitchen-garden",
        assets: ["polyhaven/planter_box_01", "polyhaven/planter_box_02", "polyhaven/planter_box_03"],
        area: rect(-13, -44, 9, 10),
        density: 9,
        seed: 21,
        height: 0.5,
        scaleRange: [0.95, 1.05],
        material: "vegetable-green",
        exclude: keepOff(rect(-10.5, -42.6, 6, 7.2)),
      },
      {
        id: "orchard",
        assets: ["polyhaven/tree_small_02"],
        area: rect(-14, -60, 28, 14),
        density: 1,
        seed: 31,
        height: 4.2,
        scaleRange: [0.9, 1.15],
        material: "orchard-green",
        arrangement: "rows",
        rowSpacing: [5.5, 4.5],
        exclude: keepOff(),
      },
    ],

    paving,

    masses: [
      { id: "n-01", footprint: rect(-34, 15, 11, 9), height: 6.0, material: "render-neighbour" },
      { id: "n-02", footprint: rect(-16, 15, 10, 8), height: 5.6, material: "render-neighbour" },
      { id: "n-03", footprint: rect(4, 15, 12, 9), height: 6.4, material: "render-neighbour" },
      { id: "n-04", footprint: rect(24, 15, 10, 8), height: 5.8, material: "render-neighbour" },
    ],

    roads: [
      {
        id: "road",
        path: [
          [-70, 5],
          [-20, 4.8],
          [20, 5.1],
          [70, 4.9],
        ],
        width: 6,
        material: "asphalt-road",
      },
      {
        id: "drive",
        path: [
          [CARRIAGE_X, 1.5],
          [CARRIAGE_X, -6],
          [7.4, -11],
          [10.5, -15.2],
        ],
        width: DRIVE_W,
        material: "gravel-alley",
      },
    ],
  },

  animation: {
    duration: 12,
    loop: true,
    tracks: [
      {
        id: "sun-path",
        target: "solar.minutes",
        keyframes: [
          { at: 0, value: 6 * 60, easing: "out" },
          { at: 6, value: 13 * 60, easing: "inOut" },
          { at: 12, value: 20 * 60, easing: "in" },
        ],
      },
    ],
  },

  shots: [
    {
      id: "overview",
      name: "Overview",
      camera: { position: [40, 34, 22], target: [0, 0, -26], focalLength: 30 },
      render: { width: 1920, height: 1080, samples: 600 },
    },
    {
      id: "approach",
      name: "Approach from the gate",
      camera: { position: [1.2, 1.72, -0.8], target: [1.2, 1.6, -20], focalLength: 35 },
      render: { width: 1920, height: 1080, samples: 600 },
    },
    {
      id: "garden-threequarter",
      name: "Garden three-quarter",
      camera: { position: [13.5, 4.4, -41.5], target: [-1.8, 2.4, -30.6], focalLength: 40 },
      solar: { date: "2026-09-12", time: "08:40", hdri: "kloppenheim_02" },
      render: { width: 1920, height: 1080, samples: 600 },
    },
    {
      id: "porch-evening",
      name: "Porch, evening",
      camera: { position: [-16.5, 2.6, -19.5], target: [-7.5, 2.1, -27], focalLength: 50 },
      solar: { date: "2026-09-12", time: "18:35", hdri: "kloppenheim_02" },
      render: { width: 1920, height: 1080, samples: 600 },
    },
  ],
};

export default greenhollow;
