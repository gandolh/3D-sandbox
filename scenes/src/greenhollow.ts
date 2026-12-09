import {
  doorOpening,
  type FixtureInput,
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

const HOUSE = rect(-5.5, -32, 11, 12);

const NIGHT = -24.4;
const EAST_PART = 2.06;
const BATH_W = -2.0;
const BATH_E = 0.2;
const BATH_N = -23.0;
const WALL_FACE = 0.15;
const PART_FACE = 0.06;
const PORCH = rect(-9.5, -31, 4, 8);
const PORCH_W = -9.5;
const PORCH_N = -31.0;
const PORCH_S = -23.0;
const HOUSE_OUT_W = -5.5 - WALL_FACE;
const HOUSE_OUT_E = 5.5 + WALL_FACE;
const HOUSE_OUT_N = -32 - WALL_FACE;
const HOUSE_OUT_S = -20 + WALL_FACE;
const HOUSE_OUTSIDE: [number, number][] = [
  [HOUSE_OUT_W, HOUSE_OUT_S],
  [HOUSE_OUT_E, HOUSE_OUT_S],
  [HOUSE_OUT_E, HOUSE_OUT_N],
  [HOUSE_OUT_W, HOUSE_OUT_N],
];
const PARAPET_HEIGHT = 0.9;
const PORCH_ROOF_LOW = 2.1;
const PORCH_BEAM_TOP = 2.165;
const GARAGE = rect(7, -27, 7, 7);
const GREENHOUSE = rect(-10, -42, 5, 6);

let houseWalls = wallsFromFootprint(HOUSE, { material: "plaster-lime", thickness: 0.3 });

houseWalls = withOpenings(houseWalls, "W-01", [
  windowOpening("w-f1", 0.65, 1.5, 1.45, 0.85),
  windowOpening("w-f2", 3.95, 0.9, 0.9, 1.3),
  doorOpening("d-front", 6.1, 1.2, 2.3),
  windowOpening("w-f3", 8.65, 1.2, 1.45, 0.85),
]);

houseWalls = withOpenings(houseWalls, "W-02", [
  windowOpening("w-e1", 1.9, 1.6, 1.3, 0.95),
  windowOpening("w-e2", 5.0, 1.4, 1.0, 1.1),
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

const IN_S_FACE = -20 - WALL_FACE;
const IN_N_FACE = -32 + WALL_FACE;
const IN_W_FACE = -5.5 + WALL_FACE;
const IN_E_FACE = 5.5 - WALL_FACE;

const houseInternals: WallSpec[] = [
  partition("P-band", [IN_W_FACE, NIGHT], [IN_E_FACE, NIGHT], [doorOpening("d-living", 5.95, 1.2, 2.3)]),
  partition(
    "P-east",
    [EAST_PART, IN_S_FACE],
    [EAST_PART, IN_N_FACE],
    [doorOpening("d-bed2", 2.75, 0.9, 2.1), doorOpening("d-kitchen", 6.35, 1.4, 2.3)],
  ),
  partition("P-bath-w", [BATH_W, IN_S_FACE], [BATH_W, NIGHT], [doorOpening("d-bed1", 3.05, 0.9, 2.1)]),
  partition("P-bath-e", [BATH_E, IN_S_FACE], [BATH_E, BATH_N], [doorOpening("d-bath", 1.15, 0.8, 2.1)]),
  partition("P-bath-n", [BATH_W, BATH_N], [BATH_E, BATH_N]),
  {
    id: "P-chimney",
    start: [-4.4, NIGHT],
    end: [-3.0, NIGHT],
    material: "plaster-lime",
    thickness: 0.7,
    height: 8.4,
    openings: [],
  },
];
houseWalls = [...houseWalls, ...houseInternals];

const PARAPET = { material: "porch-boards", thickness: 0.08, height: PARAPET_HEIGHT } as const;
const porchGap = (id: string, offset: number) => doorOpening(id, offset, 1.1, PARAPET_HEIGHT);
const porchWalls: WallSpec[] = [
  { id: "porch-w", start: [PORCH_W, PORCH_S], end: [PORCH_W, PORCH_N], ...PARAPET, openings: [] },
  {
    id: "porch-n",
    start: [PORCH_W, PORCH_N],
    end: [HOUSE_OUT_W, PORCH_N],
    ...PARAPET,
    openings: [porchGap("gap-garden", 1.2)],
  },
  {
    id: "porch-s",
    start: [PORCH_W, PORCH_S],
    end: [HOUSE_OUT_W, PORCH_S],
    ...PARAPET,
    openings: [porchGap("gap-lawn", 1.4)],
  },
];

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

const room = (
  id: string,
  name: string,
  use: "living" | "bed" | "kitchen" | "bath" | "hall" | "store" | "utility",
  polygon: [number, number][],
  floor?: string,
) => ({ id, name, use, polygon, ...(floor === undefined ? {} : { floor }) });

const HALL_E = EAST_PART - PART_FACE;
const HALL_W = BATH_E + PART_FACE;
const BATH_FACE_W = BATH_W + PART_FACE;
const BATH_FACE_E = BATH_E - PART_FACE;
const BATH_FACE_N = BATH_N + PART_FACE;
const HALL_LEG_N = BATH_N - PART_FACE;
const NIGHT_S = NIGHT + PART_FACE;
const NIGHT_N = NIGHT - PART_FACE;
const BED_1_E = BATH_W - PART_FACE;
const CHIMNEY_W = -4.4 - 0.05;
const CHIMNEY_E = -3.0 + 0.05;

const houseRooms = [
  room(
    "r-hall",
    "Hall",
    "hall",
    [
      [HALL_W, IN_S_FACE],
      [HALL_E, IN_S_FACE],
      [HALL_E, NIGHT_S],
      [BATH_FACE_W, NIGHT_S],
      [BATH_FACE_W, HALL_LEG_N],
      [HALL_W, HALL_LEG_N],
    ],
    "oak-planks",
  ),
  room(
    "r-bath",
    "Bathroom",
    "bath",
    [
      [BATH_FACE_W, IN_S_FACE],
      [BATH_FACE_E, IN_S_FACE],
      [BATH_FACE_E, BATH_FACE_N],
      [BATH_FACE_W, BATH_FACE_N],
    ],
    "bath-tiles",
  ),
  room(
    "r-bed-1",
    "Bedroom 1",
    "bed",
    [
      [IN_W_FACE, IN_S_FACE],
      [BED_1_E, IN_S_FACE],
      [BED_1_E, NIGHT_S],
      [CHIMNEY_E, NIGHT_S],
      [CHIMNEY_E, NIGHT + 0.35],
      [CHIMNEY_W, NIGHT + 0.35],
      [CHIMNEY_W, NIGHT_S],
      [IN_W_FACE, NIGHT_S],
    ],
    "oak-planks",
  ),
  room(
    "r-bed-2",
    "Bedroom 2",
    "bed",
    [
      [EAST_PART + PART_FACE, IN_S_FACE],
      [IN_E_FACE, IN_S_FACE],
      [IN_E_FACE, NIGHT_S],
      [EAST_PART + PART_FACE, NIGHT_S],
    ],
    "oak-planks",
  ),
  room(
    "r-living",
    "Living Room",
    "living",
    [
      [IN_W_FACE, NIGHT_N],
      [CHIMNEY_W, NIGHT_N],
      [CHIMNEY_W, NIGHT - 0.35],
      [CHIMNEY_E, NIGHT - 0.35],
      [CHIMNEY_E, NIGHT_N],
      [HALL_E, NIGHT_N],
      [HALL_E, IN_N_FACE],
      [IN_W_FACE, IN_N_FACE],
    ],
    "oak-planks",
  ),
  room(
    "r-kitchen",
    "Kitchen",
    "kitchen",
    [
      [EAST_PART + PART_FACE, NIGHT_N],
      [IN_E_FACE, NIGHT_N],
      [IN_E_FACE, IN_N_FACE],
      [EAST_PART + PART_FACE, IN_N_FACE],
    ],
    "kitchen-tiles",
  ),
];

const ON_FLOOR = 0.01;
const ON_RUG = 0.02;
const OFF_WALL = 0.02;
const FACES_NORTH = 180;
const FACES_EAST = 90;
const FACES_WEST = -90;
const FACES_SOUTH = 0;

const HEARTH_X = -3.7;
const CHIMNEY_FACE = NIGHT - 0.35;
const STOVE_HALF_DEPTH = 1.335 / 2;
const STOVE_BODY_OFFSET = 0.11;
const STOVE_Z = CHIMNEY_FACE - OFF_WALL - STOVE_HALF_DEPTH;
const RUG_Z = -27.15;
const LOW_TABLE_Z = -27.3;
const SOFA_FRONT = -28.0;
const SOFA_Z = SOFA_FRONT - 0.787 / 2;

const DRESSER_X = -1.2;
const DRESSER_Z = NIGHT_N - OFF_WALL - 0.729 / 2;
const DRESSER_WEST = DRESSER_X - 0.997 / 2;
const PLATES_X = (CHIMNEY_E + DRESSER_WEST) / 2;
const PLATE_CENTRE = 1.6;
const PLATE_Z = NIGHT_N - OFF_WALL;
const PLATE_SPACING = 0.31;
const FACE_OUT = 90;

const DINING_X = 0.4;
const DINING_Z = -29.43;
const DINING_HALF_LENGTH = 2.256 / 2;
const DINING_HALF_WIDTH = 1.39 / 2;
const CHAIR_DEPTH = 0.662;
const TUCK = 0.12;
const CHAIR_OUT = CHAIR_DEPTH / 2 - TUCK;
const SIDE_CHAIR_Z = 0.45;

const HALL_BENCH_DEPTH = 0.497;

const RUN_BACK = IN_E_FACE - OFF_WALL;
const RUN_DEPTH = 0.6;
const RUN_X = RUN_BACK - RUN_DEPTH / 2;
const RUN_SOUTH = NIGHT_N - OFF_WALL;
const W_E2_SOUTH = -25.0;
const W_E2_NORTH = -26.4;
const COOKER_SOUTH = -26.8;
const COOKER_SLOT = 0.52;
const COOKER_DEPTH = 0.648;
const RUN_NORTH = -28.52;
const WALL_UNIT_SOUTH = W_E2_NORTH - 0.05;
const WALL_UNIT_DEPTH = 0.35;
const WALL_UNIT_UNDERSIDE = 1.45 + ON_FLOOR;

const BREAKFAST_LENGTH = 1.134;
const BREAKFAST_DEPTH = 0.706;
const BREAKFAST_X = RUN_BACK - BREAKFAST_LENGTH / 2;
const BREAKFAST_Z = -29.75;
const BREAKFAST_CHAIR_X = 4.4;

const BED_1_BREAST = NIGHT + 0.35;
const BED_1_WIDTH = 1.6;
const BED_1_LENGTH = 2.05;
const BED_1_DOOR_SIDE = 0.92;
const BED_1_X = BED_1_E - BED_1_DOOR_SIDE - BED_1_WIDTH / 2;
const BED_1_Z = BED_1_BREAST + OFF_WALL + BED_1_LENGTH / 2;
const BED_1_WEST = BED_1_X - BED_1_WIDTH / 2;
const BESIDE_BED = 0.03;
const NIGHTSTAND_WIDTH = 0.505;
const NIGHTSTAND_DEPTH = 0.509;
const NIGHTSTAND_X = BED_1_WEST - BESIDE_BED - NIGHTSTAND_WIDTH / 2;
const NIGHTSTAND_Z = NIGHT_S + OFF_WALL + NIGHTSTAND_DEPTH / 2;
const NIGHTSTAND_FRONT = NIGHTSTAND_Z + NIGHTSTAND_DEPTH / 2;
const BEDSIDE_RUG_WIDTH = 0.7;
const BEDSIDE_RUG_LENGTH = 1.6;
const BEDSIDE_RUG_NORTH = NIGHTSTAND_FRONT + 0.06;
const BED_PLATE_CENTRE = 1.45;
const WARDROBE_DEPTH = 0.6;
const WARDROBE_1_WIDTH = 0.9;

const BED_2_W = EAST_PART + PART_FACE;
const DAY_BED_LENGTH = 1.973;
const DAY_BED_DEPTH = 0.855;
const DAY_BED_WEST = BED_2_W + 1.05;
const DAY_BED_X = DAY_BED_WEST + DAY_BED_LENGTH / 2;
const DAY_BED_Z = NIGHT_S + OFF_WALL + DAY_BED_DEPTH / 2;
const DAY_BED_FRONT = NIGHT_S + OFF_WALL + DAY_BED_DEPTH;
const BED_CLEAR = 0.6;
const DAY_BED_PLATE_SPACING = 0.4;
const DESK_SCALE = 1.43;
const DESK_LENGTH = 0.916 * DESK_SCALE;
const DESK_DEPTH = 0.44 * DESK_SCALE;
const DESK_X = IN_E_FACE - OFF_WALL - DESK_DEPTH / 2;
const DESK_Z = DAY_BED_FRONT + BED_CLEAR + 0.02 + DESK_LENGTH / 2;
const DESK_CHAIR_X = DESK_X - DESK_DEPTH / 2 - 0.01 - CHAIR_DEPTH / 2;
const BOOKCASE_WIDTH = 0.997;
const BOOKCASE_DEPTH = 0.729;
const WARDROBE_2_WIDTH = 1.2;
const ROOM_RUG_WIDTH = 1.2;
const ROOM_RUG_LENGTH = 2.0;
const ROOM_RUG_X = BED_2_W + OFF_WALL + WARDROBE_DEPTH + 0.06 + ROOM_RUG_WIDTH / 2;
const ROOM_RUG_Z = -22.0;

const BATH_LENGTH = 1.7;
const BATH_DEPTH = 0.75;
const BATH_SOUTH = BATH_FACE_N + OFF_WALL + BATH_DEPTH;
const WC_DEPTH = 0.65;
const BASIN_DEPTH = 0.46;
const BASIN_X = -1.1;
const BASIN_NORTH = IN_S_FACE - OFF_WALL - BASIN_DEPTH;

const span = (south: number, north: number) => ({ z: (south + north) / 2, width: south - north });

const fixtures: FixtureInput[] = [
  {
    id: "rug-hearth",
    kind: "rug",
    position: [HEARTH_X, ON_FLOOR, RUG_Z],
    width: 2.4,
    depth: 1.6,
    material: "rug-woven",
  },
  {
    id: "rug-hall",
    kind: "rug",
    position: [0.75, ON_FLOOR, -22.55],
    width: 0.75,
    depth: 2.6,
    material: "rug-woven",
  },
  {
    id: "k-fridge",
    kind: "tall-unit",
    position: [RUN_X, ON_FLOOR, span(RUN_SOUTH, W_E2_SOUTH).z],
    rotationY: FACES_WEST,
    width: span(RUN_SOUTH, W_E2_SOUTH).width,
    material: "kitchen-sage",
  },
  {
    id: "k-base-window",
    kind: "base-units",
    position: [RUN_X, ON_FLOOR, span(W_E2_SOUTH, COOKER_SOUTH).z],
    rotationY: FACES_WEST,
    width: span(W_E2_SOUTH, COOKER_SOUTH).width,
    material: "kitchen-sage",
    finish: "oak-planks",
  },
  {
    id: "k-base-end",
    kind: "base-units",
    position: [RUN_X, ON_FLOOR, span(COOKER_SOUTH - COOKER_SLOT, RUN_NORTH).z],
    rotationY: FACES_WEST,
    width: span(COOKER_SOUTH - COOKER_SLOT, RUN_NORTH).width,
    material: "kitchen-sage",
    finish: "oak-planks",
  },
  {
    id: "k-wall",
    kind: "wall-units",
    position: [RUN_BACK - WALL_UNIT_DEPTH / 2, WALL_UNIT_UNDERSIDE, span(WALL_UNIT_SOUTH, RUN_NORTH).z],
    rotationY: FACES_WEST,
    width: span(WALL_UNIT_SOUTH, RUN_NORTH).width,
    depth: WALL_UNIT_DEPTH,
    material: "kitchen-sage",
  },
  {
    id: "bed-1",
    kind: "bed",
    position: [BED_1_X, ON_FLOOR, BED_1_Z],
    width: BED_1_WIDTH,
    depth: BED_1_LENGTH,
    material: "oak-planks",
    finish: "linen-white",
  },
  {
    id: "rug-bed-1",
    kind: "rug",
    position: [BED_1_WEST - BESIDE_BED - BEDSIDE_RUG_WIDTH / 2, ON_FLOOR, BEDSIDE_RUG_NORTH + BEDSIDE_RUG_LENGTH / 2],
    width: BEDSIDE_RUG_WIDTH,
    depth: BEDSIDE_RUG_LENGTH,
    material: "rug-wool",
  },
  {
    id: "wardrobe-1",
    kind: "wardrobe",
    position: [BED_1_E - OFF_WALL - WARDROBE_DEPTH / 2, ON_FLOOR, IN_S_FACE - OFF_WALL - WARDROBE_1_WIDTH / 2],
    rotationY: FACES_WEST,
    width: WARDROBE_1_WIDTH,
    depth: WARDROBE_DEPTH,
    material: "wardrobe-white",
  },
  {
    id: "wardrobe-2",
    kind: "wardrobe",
    position: [BED_2_W + OFF_WALL + WARDROBE_DEPTH / 2, ON_FLOOR, IN_S_FACE - OFF_WALL - WARDROBE_2_WIDTH / 2],
    rotationY: FACES_EAST,
    width: WARDROBE_2_WIDTH,
    depth: WARDROBE_DEPTH,
    material: "wardrobe-white",
  },
  {
    id: "rug-bed-2",
    kind: "rug",
    position: [ROOM_RUG_X, ON_FLOOR, ROOM_RUG_Z],
    width: ROOM_RUG_WIDTH,
    depth: ROOM_RUG_LENGTH,
    material: "rug-wool",
  },
  {
    id: "bath",
    kind: "bath",
    position: [BATH_FACE_W + OFF_WALL + BATH_LENGTH / 2, ON_FLOOR, BATH_FACE_N + OFF_WALL + BATH_DEPTH / 2],
    width: BATH_LENGTH,
    depth: BATH_DEPTH,
    material: "ceramic-white",
  },
  {
    id: "wc",
    kind: "wc",
    position: [BATH_FACE_W + OFF_WALL + WC_DEPTH / 2, ON_FLOOR, (BATH_SOUTH + BASIN_NORTH) / 2],
    rotationY: FACES_EAST,
    material: "ceramic-white",
  },
  {
    id: "basin",
    kind: "basin",
    position: [BASIN_X, ON_FLOOR, BASIN_NORTH + BASIN_DEPTH / 2],
    rotationY: FACES_NORTH,
    material: "ceramic-white",
    finish: "oak-planks",
  },
];

type Spot = [number, number, number];

const placed = (id: string, model: string, position: Spot, rotationY = 0) => ({
  id,
  asset: `polyhaven/${model}`,
  position,
  rotationY,
});

const chair = (id: string, x: number, z: number, rotationY: number) =>
  placed(id, "painted_wooden_chair_02", [x, ON_FLOOR, z], rotationY);

const hung = (id: string, model: string, position: Spot, rotationY: number) => ({
  ...placed(id, model, position, rotationY),
  rotationX: FACE_OUT,
});

const plate = (id: string, dx: number) =>
  hung(id, "carved_wooden_plate", [PLATES_X + dx, PLATE_CENTRE, PLATE_Z], FACES_NORTH);

const bedPlate = (id: string, dx: number) =>
  hung(id, "carved_wooden_plate", [BED_1_X + dx, BED_PLATE_CENTRE, BED_1_BREAST + OFF_WALL], FACES_SOUTH);

const dayBedPlate = (id: string, dx: number) =>
  hung(id, "carved_wooden_plate", [DAY_BED_X + dx, PLATE_CENTRE, NIGHT_S + OFF_WALL], FACES_SOUTH);

const DINING_W = DINING_X - DINING_HALF_WIDTH - CHAIR_OUT;
const DINING_E = DINING_X + DINING_HALF_WIDTH + CHAIR_OUT;

const dayRooms = [
  placed("stove-hearth", "scandinavian_masonry_heater", [HEARTH_X + STOVE_BODY_OFFSET, ON_FLOOR, STOVE_Z], FACES_NORTH),
  placed("table-low", "WoodenTable_01", [HEARTH_X, ON_RUG, LOW_TABLE_Z]),
  placed("sofa-hearth", "painted_wooden_sofa", [HEARTH_X, ON_FLOOR, SOFA_Z]),
  placed("rocker-hearth", "Rockingchair_01", [-1.9, ON_FLOOR, -26.9], -45),
  placed("dresser", "painted_wooden_cabinet_02", [DRESSER_X, ON_FLOOR, DRESSER_Z], FACES_NORTH),
  plate("plate-1", -PLATE_SPACING),
  plate("plate-2", 0),
  plate("plate-3", PLATE_SPACING),
  placed("table-dining", "dining_table", [DINING_X, ON_FLOOR, DINING_Z], FACES_EAST),
  chair("chair-dining-w1", DINING_W, DINING_Z + SIDE_CHAIR_Z, FACES_EAST),
  chair("chair-dining-w2", DINING_W, DINING_Z - SIDE_CHAIR_Z, FACES_EAST),
  chair("chair-dining-e1", DINING_E, DINING_Z + SIDE_CHAIR_Z, FACES_WEST),
  chair("chair-dining-e2", DINING_E, DINING_Z - SIDE_CHAIR_Z, FACES_WEST),
  chair("chair-dining-s", DINING_X, DINING_Z + DINING_HALF_LENGTH + CHAIR_OUT, FACES_NORTH),
  chair("chair-dining-n", DINING_X, DINING_Z - DINING_HALF_LENGTH - CHAIR_OUT, 0),
  placed(
    "bench-hall",
    "painted_wooden_bench",
    [HALL_E - OFF_WALL - HALL_BENCH_DEPTH / 2, ON_FLOOR, -21.85],
    FACES_WEST,
  ),
  placed(
    "cooker",
    "electric_stove",
    [RUN_BACK - COOKER_DEPTH / 2, ON_FLOOR, COOKER_SOUTH - COOKER_SLOT / 2],
    FACES_WEST,
  ),
  placed("table-breakfast", "wooden_table_02", [BREAKFAST_X, ON_FLOOR, BREAKFAST_Z]),
  chair("chair-breakfast-s", BREAKFAST_CHAIR_X, BREAKFAST_Z + BREAKFAST_DEPTH / 2 + CHAIR_OUT, FACES_NORTH),
  chair("chair-breakfast-n", BREAKFAST_CHAIR_X, BREAKFAST_Z - BREAKFAST_DEPTH / 2 - CHAIR_OUT, 0),
];

const nightRooms = [
  placed("nightstand", "painted_wooden_nightstand", [NIGHTSTAND_X, ON_FLOOR, NIGHTSTAND_Z]),
  bedPlate("plate-bed-1", -PLATE_SPACING),
  bedPlate("plate-bed-2", 0),
  bedPlate("plate-bed-3", PLATE_SPACING),
  placed("day-bed", "vintage_day_bed", [DAY_BED_X, ON_FLOOR, DAY_BED_Z]),
  dayBedPlate("plate-day-bed-1", -DAY_BED_PLATE_SPACING / 2),
  dayBedPlate("plate-day-bed-2", DAY_BED_PLATE_SPACING / 2),
  { ...placed("desk", "small_wooden_table_01", [DESK_X, ON_FLOOR, DESK_Z], FACES_WEST), scale: DESK_SCALE },
  chair("chair-desk", DESK_CHAIR_X, DESK_Z, FACES_EAST),
  placed(
    "bookcase",
    "painted_wooden_cabinet_02",
    [IN_E_FACE - OFF_WALL - BOOKCASE_DEPTH / 2, ON_FLOOR, IN_S_FACE - OFF_WALL - BOOKCASE_WIDTH / 2],
    FACES_WEST,
  ),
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

  {
    id: "pave-garden-path",
    polygon: between(-8.3, PORCH_N, -7.2, -36.0),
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
    "wood-oak-dark": {
      label: "Dark Oak",
      source: "ambientcg",
      slug: "Wood049",
      baseColor: "#4E3524",
      textureScale: 1.0,
      roughness: 0.72,
    },
    "porch-boards": {
      label: "Plank Boarding",
      source: "polyhaven",
      slug: "brown_planks_09",
      baseColor: "#8A6A4A",
      textureScale: 1.0,
      textureRotation: 90,
      roughness: 0.86,
    },
    "porch-deck": {
      label: "Plank Deck",
      source: "polyhaven",
      slug: "brown_planks_09",
      baseColor: "#8A6A4A",
      textureScale: 1.0,
      textureRotation: 90,
      roughness: 0.82,
    },
    "oak-planks": {
      label: "Oak Planks",
      source: "polyhaven",
      slug: "oak_wood_planks",
      baseColor: "#A47448",
      textureScale: 1.2,
      textureRotation: 90,
      roughness: 0.55,
    },
    "kitchen-tiles": {
      label: "Ceramic Floor Tile",
      source: "polyhaven",
      slug: "brown_floor_tiles",
      baseColor: "#9A7652",
      textureScale: 1.7,
      roughness: 0.6,
    },
    "rug-woven": {
      label: "Woven Wool Rug",
      source: "ambientcg",
      slug: "Fabric085",
      baseColor: "#A2452D",
      textureScale: 0.3,
      roughness: 0.95,
    },
    "kitchen-sage": {
      label: "Sage Kitchen Front",
      source: "procedural",
      baseColor: "#7D8F86",
      roughness: 0.55,
    },
    "bath-tiles": {
      label: "Small Ceramic Floor Tile",
      source: "polyhaven",
      slug: "floor_tiles_08",
      baseColor: "#E2DBCD",
      textureScale: 0.75,
      roughness: 0.35,
    },
    "rug-wool": {
      label: "Cream Wool Rug",
      source: "ambientcg",
      slug: "Carpet016",
      baseColor: "#DCD4C2",
      textureScale: 0.6,
      roughness: 0.97,
    },
    "linen-white": {
      label: "White Linen",
      source: "procedural",
      baseColor: "#EDE7DC",
      roughness: 0.9,
    },
    "wardrobe-white": {
      label: "Painted White-Grey",
      source: "procedural",
      baseColor: "#D7D5CD",
      roughness: 0.6,
    },
    "ceramic-white": {
      label: "White Ceramic",
      source: "procedural",
      baseColor: "#F2F0EB",
      roughness: 0.15,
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
        walls: [...houseWalls, ...garageWalls, ...greenhouseWalls, boundaryWall, ...porchWalls],
        rooms: houseRooms,
        slabs: [
          { id: "slab-house", polygon: HOUSE, thickness: 0.3, material: "slab-concrete" },
          { id: "slab-porch", polygon: PORCH, thickness: 0.2, material: "porch-deck" },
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
        kind: "shed",
        footprint: between(-9.9, -31.4, HOUSE_OUT_W, -22.6),
        baseElevation: PORCH_ROOF_LOW,
        pitch: 9,
        fall: 270,
        overhang: 0,
        material: "roof-clay-tile",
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

    fixtures,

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
        kind: "veranda",
        path: [
          [PORCH_W, PORCH_S],
          [PORCH_W, PORCH_N],
        ],
        width: 0.16,
        height: PORCH_BEAM_TOP,
        spacing: 2.0,
        material: "wood-oak-dark",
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
      ...dayRooms,
      ...nightRooms,
      { id: "bench-vine", asset: "polyhaven/painted_wooden_bench", position: [0, 0.5, -12.0], rotationY: 90 },
      { id: "bench-porch", asset: "polyhaven/painted_wooden_bench", position: [-5.95, 0, -24.1], rotationY: -90 },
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
        exclude: keepOff(HOUSE_OUTSIDE),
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
        exclude: keepOff(HOUSE_OUTSIDE),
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
