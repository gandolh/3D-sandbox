import { type Plan, POST_WIDTH, type Run, wallAngle, itemAt } from "@solstice/schema";
import * as THREE from "three";
import { ensureStandardAttributes } from "../attributes.js";
import { mergeSimple } from "../context/scatter.js";
import { mulberry32, randomBetween } from "../random.js";

const POST = POST_WIDTH;
const BEAM = 0.07;

interface Segment {
  from: Plan;
  to: Plan;
  length: number;
  angle: number;
}

function segments(path: readonly Plan[]): Segment[] {
  const out: Segment[] = [];
  for (let i = 1; i < path.length; i++) {
    const from = itemAt(path, i - 1);
    const to = itemAt(path, i);
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    if (length < 1e-6) continue;
    const angle = wallAngle({ start: [from[0], from[1]], end: [to[0], to[1]] });
    out.push({ from, to, length, angle });
  }
  return out;
}

export function runLength(run: Run): number {
  return segments(run.path).reduce((sum, s) => sum + s.length, 0);
}

function boxAt(segment: Segment, t: number, size: [number, number, number], baseY: number): THREE.BufferGeometry {
  const geometry = new THREE.BoxGeometry(...size);
  geometry.translate(0, size[1] / 2 + baseY, 0);
  geometry.rotateY(segment.angle);
  const u = t / segment.length;
  geometry.translate(
    segment.from[0] + (segment.to[0] - segment.from[0]) * u,
    0,
    segment.from[1] + (segment.to[1] - segment.from[1]) * u,
  );
  return geometry;
}

function hedgeParts(run: Run): THREE.BufferGeometry[] {
  return segments(run.path).map((segment) => {
    const geometry = new THREE.BoxGeometry(segment.length, run.height, run.width);
    geometry.translate(0, run.height / 2, 0);
    geometry.rotateY(segment.angle);
    geometry.translate((segment.from[0] + segment.to[0]) / 2, 0, (segment.from[1] + segment.to[1]) / 2);
    return geometry;
  });
}

function sidesFor(run: Run): number[] {
  return run.kind === "fence" ? [0] : [-run.width / 2, run.width / 2];
}

function posts(run: Run, height: number): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  for (const segment of segments(run.path)) {
    const bays = Math.max(1, Math.round(segment.length / run.spacing));
    const step = segment.length / bays;
    for (let i = 0; i <= bays; i++) {
      for (const side of sidesFor(run)) {
        const post = boxAt(segment, i * step, [POST, height, POST], 0);
        post.translate(Math.sin(segment.angle) * side * -1, 0, Math.cos(segment.angle) * side * -1);
        out.push(post);
      }
    }
  }
  return out;
}

function beams(run: Run, height: number, rafters: boolean): THREE.BufferGeometry[] {
  const half = run.width / 2;
  const out: THREE.BufferGeometry[] = [];
  const rails: readonly { side: number; at: number }[] =
    run.kind === "fence"
      ? [
          { side: 0, at: height - BEAM / 2 },
          { side: 0, at: height * 0.45 },
        ]
      : [
          { side: -half, at: height - BEAM / 2 },
          { side: half, at: height - BEAM / 2 },
        ];
  for (const segment of segments(run.path)) {
    for (const { side, at } of rails) {
      const beam = new THREE.BoxGeometry(segment.length, BEAM, BEAM);
      beam.translate(0, at, 0);
      beam.rotateY(segment.angle);
      beam.translate(
        (segment.from[0] + segment.to[0]) / 2 + Math.sin(segment.angle) * side * -1,
        0,
        (segment.from[1] + segment.to[1]) / 2 + Math.cos(segment.angle) * side * -1,
      );
      out.push(beam);
    }
    if (!rafters) continue;

    const bays = Math.max(1, Math.round(segment.length / (run.spacing / 2)));
    const step = segment.length / bays;
    for (let i = 0; i <= bays; i++) {
      const rafter = boxAt(segment, i * step, [BEAM, BEAM, run.width + 0.3], height - BEAM);
      out.push(rafter);
    }
  }
  return out;
}

const VERANDA_BEAM = 0.16;
const BRACE_DROP = 0.55;

function braceAt(segment: Segment, t: number, toward: 1 | -1, post: number, under: number): THREE.BufferGeometry {
  const section = post / 2;
  const cut = section / Math.SQRT2;
  const face = post / 2;
  const low = under - BRACE_DROP;
  const at = (along: number, up: number) => new THREE.Vector2(toward * along, up);
  const shape = new THREE.Shape([
    at(face, low - cut),
    at(face + BRACE_DROP + cut, under),
    at(face + BRACE_DROP - cut, under),
    at(face, low + cut),
  ]);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: section, bevelEnabled: false });
  geometry.translate(0, 0, -section / 2);
  geometry.rotateY(segment.angle);
  const u = t / segment.length;
  geometry.translate(
    segment.from[0] + (segment.to[0] - segment.from[0]) * u,
    0,
    segment.from[1] + (segment.to[1] - segment.from[1]) * u,
  );
  return geometry;
}

function verandaParts(run: Run): THREE.BufferGeometry[] {
  const post = run.width;
  const under = run.height - VERANDA_BEAM;
  const out: THREE.BufferGeometry[] = [];
  segments(run.path).forEach((segment, k) => {
    const bays = Math.max(1, Math.round(segment.length / run.spacing));
    const step = segment.length / bays;
    for (let i = 0; i <= bays; i++) {
      if (i > 0 || k === 0) out.push(boxAt(segment, i * step, [post, under, post], 0));
      if (i < bays) out.push(braceAt(segment, i * step, 1, post, under));
      if (i > 0) out.push(braceAt(segment, i * step, -1, post, under));
    }
    const beam = new THREE.BoxGeometry(segment.length + post, VERANDA_BEAM, post);
    beam.translate(0, under + VERANDA_BEAM / 2, 0);
    beam.rotateY(segment.angle);
    beam.translate((segment.from[0] + segment.to[0]) / 2, 0, (segment.from[1] + segment.to[1]) / 2);
    out.push(beam);
  });
  return out;
}

const LEAF = 0.34;
const LEAF_DENSITY = 34;

export interface Canopy {
  geometry: THREE.BufferGeometry;
  transforms: THREE.Matrix4[];
}

function crossedQuads(): THREE.BufferGeometry {
  const a = new THREE.PlaneGeometry(1, 1);
  const b = new THREE.PlaneGeometry(1, 1);
  b.rotateY(Math.PI / 2);
  const merged = mergeSimple([a, b]);
  a.dispose();
  b.dispose();
  return merged;
}

function canopy(run: Run, height: number): Canopy {
  const transforms: THREE.Matrix4[] = [];
  let seed = 0;
  for (const ch of run.id) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const rng = mulberry32(seed);

  const position = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const euler = new THREE.Euler();

  for (const segment of segments(run.path)) {
    const count = Math.max(1, Math.round(segment.length * run.width * LEAF_DENSITY));
    for (let i = 0; i < count; i++) {
      const along = rng() * segment.length;
      const across = randomBetween(rng, -run.width / 2 - 0.2, run.width / 2 + 0.2);
      const size = LEAF * randomBetween(rng, 0.7, 1.5);
      const tilt = -Math.PI / 2 + randomBetween(rng, -0.7, 0.7);
      const spin = rng() * Math.PI * 2;
      const lift = randomBetween(rng, 0.02, 0.26);

      const u = along / segment.length;
      position.set(
        segment.from[0] + (segment.to[0] - segment.from[0]) * u + Math.sin(segment.angle) * across * -1,
        height + lift,
        segment.from[1] + (segment.to[1] - segment.from[1]) * u + Math.cos(segment.angle) * across * -1,
      );
      euler.set(tilt, spin, 0, "YXZ");
      quaternion.setFromEuler(euler);
      scale.setScalar(size);
      transforms.push(new THREE.Matrix4().compose(position, quaternion, scale));
    }
  }

  return { geometry: ensureStandardAttributes(crossedQuads()), transforms };
}

export interface RunGeometry {
  structure: THREE.BufferGeometry[];
  climber: Canopy | null;
}

export function buildRun(run: Run): RunGeometry {
  if (run.kind === "hedge") {
    return { structure: hedgeParts(run).map(ensureStandardAttributes), climber: null };
  }
  if (run.kind === "veranda") {
    return { structure: verandaParts(run).map(ensureStandardAttributes), climber: null };
  }

  const height = run.height;
  const structure = [...posts(run, height), ...beams(run, height, run.kind === "pergola")];
  const climber = run.kind === "pergola" && run.climber !== undefined ? canopy(run, height) : null;

  return { structure: structure.map(ensureStandardAttributes), climber };
}
