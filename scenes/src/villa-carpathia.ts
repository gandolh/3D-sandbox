import {
  doorOpening,
  type PlanInput,
  rect,
  type SceneDocumentInput,
  wallsFromFootprint,
  windowOpening,
  withOpenings,
} from "@solstice/schema";

const WALL_MATERIAL = "plaster-lime-04";
const FOOTPRINT = rect(-3.2, -4.8, 6.4, 9.6);
const EAVE = 2.7;

let walls = wallsFromFootprint(FOOTPRINT, {
  material: WALL_MATERIAL,
  thickness: 0.24,
});

walls = withOpenings(walls, "W-01", [doorOpening("d-01", 2.7, 1.0, 2.1)]);
walls = withOpenings(walls, "W-02", [
  windowOpening("w-21", 1.6, 1.4, 1.2, 0.9),
  windowOpening("w-22", 6.6, 1.4, 1.2, 0.9),
]);
walls = withOpenings(walls, "W-03", [
  windowOpening("w-11", 1.1, 1.4, 1.2, 0.9),
  windowOpening("w-12", 3.9, 1.4, 1.2, 0.9),
]);

const NEIGHBOURS = [
  { id: "n-01", footprint: rect(-46, -31, 11, 9), height: 6.2, material: "render-neighbour" },
  { id: "n-02", footprint: rect(-30, -32, 10, 8), height: 5.8, material: "render-neighbour" },
  { id: "n-03", footprint: rect(-13, -32, 12, 9), height: 6.6, material: "render-neighbour" },
  { id: "n-04", footprint: rect(6, -32, 10, 8), height: 5.4, material: "render-neighbour" },
  { id: "n-05", footprint: rect(23, -32, 11, 10), height: 7.1, material: "render-neighbour" },
  { id: "n-06", footprint: rect(40, -33, 9, 8), height: 5.6, material: "render-neighbour" },
];

const grown = (footprint: PlanInput[], margin: number): PlanInput[] => {
  const xs = footprint.map(([x]) => x);
  const zs = footprint.map(([, z]) => z);
  const minX = Math.min(...xs) - margin;
  const minZ = Math.min(...zs) - margin;
  return rect(minX, minZ, Math.max(...xs) + margin - minX, Math.max(...zs) + margin - minZ);
};

const villa: SceneDocumentInput = {
  schemaVersion: 1,
  id: "villa-carpathia",
  title: "Villa Carpathia",

  site: {
    latitude: 44.4268,
    longitude: 26.1025,
    timezone: "Europe/Bucharest",
    northOffset: 0,
    terrain: { kind: "flat", size: [140, 140], material: "grass-meadow" },
  },

  solar: { date: "2026-06-21", time: "17:42", hdri: "kloppenheim_06" },

  materials: {
    [WALL_MATERIAL]: {
      label: "Lime Plaster 04",
      source: "polyhaven",
      slug: "clay_plaster",
      baseColor: "#E9E1D3",
      textureScale: 2.4,
      roughness: 0.82,
    },
    "roof-clay-tile": {
      label: "Clay Roof Tile",
      source: "polyhaven",
      slug: "roof_tiles_14",
      baseColor: "#9C5540",
      textureScale: 1.6,
      roughness: 0.68,
    },
    "slab-concrete": {
      label: "Board-formed Concrete",
      source: "ambientcg",
      slug: "Concrete034",
      baseColor: "#B9B5AD",
      textureScale: 3.0,
      roughness: 0.9,
    },
    "grass-meadow": {
      label: "Meadow Grass",
      source: "polyhaven",
      slug: "leafy_grass",
      baseColor: "#5C7B43",
      textureScale: 4.0,
      roughness: 1,
    },
    "asphalt-road": {
      label: "Worn Asphalt",
      source: "ambientcg",
      slug: "Asphalt026A",
      baseColor: "#47474A",
      textureScale: 4.0,
      roughness: 0.95,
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
        id: "ground-floor",
        name: "Ground Floor",
        elevation: 0,
        height: EAVE,
        walls,
        slabs: [{ id: "slab-ground", polygon: FOOTPRINT, thickness: 0.25, material: "slab-concrete" }],
      },
    ],
    roofs: [
      {
        id: "roof-main",
        kind: "gable",
        footprint: rect(-3.6, -5.2, 7.2, 10.4),
        baseElevation: EAVE,
        pitch: 32,
        overhang: 0.4,
        ridgeBearing: 0,
        material: "roof-clay-tile",
      },
    ],
    placements: [
      { id: "chair-01", asset: "polyhaven/ArmChair_01", position: [-1.6, 1.4, -2.2], rotationY: 156 },
      { id: "chair-02", asset: "polyhaven/ArmChair_01", position: [1.5, 0.9, -2.6], rotationY: -40 },
      {
        id: "table-01",
        asset: "polyhaven/CoffeeTable_01",
        position: [0, 2.1, -1.1],
        rotationY: 180,
        scale: 1.2,
      },
    ],
  },

  context: {
    scatter: [
      {
        id: "forest",
        assets: ["polyhaven/tree_small_02"],
        area: rect(-60, -60, 120, 120),
        density: 2.1,
        seed: 20260621,
        scaleRange: [0.8, 1.25],
        exclude: [rect(-14, -16, 28, 32), ...NEIGHBOURS.map((n) => grown(n.footprint, 2))],
      },
    ],
    masses: NEIGHBOURS,
    roads: [
      {
        id: "street",
        path: [
          [-60, -17],
          [-20, -17.4],
          [20, -17.2],
          [60, -17.6],
        ],
        width: 6,
        material: "asphalt-road",
      },
    ],
  },

  shots: [
    {
      id: "sw-threequarter",
      name: "South-west",
      camera: { position: [-14.5, 6.2, 12.8], target: [0, 2.4, 0], focalLength: 35 },
      render: { width: 1920, height: 1080, samples: 600 },
    },
    {
      id: "garden-elevation",
      name: "Garden elevation",
      camera: { position: [0, 3.2, -22], target: [0, 2.6, 0], focalLength: 85 },
      solar: { date: "2026-06-21", time: "07:15", hdri: "kloppenheim_02" },
      render: { width: 2560, height: 1440, samples: 600 },
    },
  ],
};

export default villa;
