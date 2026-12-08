import { type SceneDocument, wallEnds } from "@solstice/schema";
import * as THREE from "three";
import { Evaluator } from "three-bvh-csg";
import type { AssetSource, MaterialSource } from "./assets.js";
import { ensureStandardAttributes } from "./attributes.js";
import type { GeometryCache } from "./cache.js";
import { buildImpostorGeometry, impostorMaterial } from "./context/impostor.js";
import { buildMass, buildPaving, buildRoad } from "./context/masses.js";
import { buildScatterMesh, mergeSimple, type ScatterInstance, scatterInstances } from "./context/scatter.js";
import { buildTerrain, groundSlabs } from "./context/terrain.js";
import { buildMaterials, resolveMaterial } from "./materials.js";
import { extrudePolygon } from "./polygon.js";
import { buildFixture, buildFloor } from "./subject/fixtures.js";
import { buildRoof, UnsupportedRoofError } from "./subject/roofs.js";
import { buildRun } from "./subject/runs.js";
import { buildWall } from "./subject/walls.js";
import { boxProjectUv } from "./uv.js";

export * from "./assets.js";
export * from "./attributes.js";
export * from "./cache.js";
export * from "./context/impostor.js";
export * from "./context/masses.js";
export * from "./context/scatter.js";
export * from "./context/terrain.js";
export * from "./materials.js";
export * from "./polygon.js";
export * from "./random.js";
export * from "./subject/fixtures.js";
export * from "./subject/roofs.js";
export * from "./subject/runs.js";
export * from "./subject/walls.js";
export * from "./uv.js";

export interface TierStats {
  meshes: number;
  triangles: number;
}

export interface SceneStats {
  subject: TierStats;
  context: TierStats;
  instances: number;
  get triangles(): number;
}

export interface GeneratedScene {
  root: THREE.Group;
  subject: THREE.Group;
  context: THREE.Group;
  stats: SceneStats;
  dispose(): void;
}

export interface GenerateOptions {
  includeContext?: boolean;
  includeTerrain?: boolean;
  assets?: AssetSource;
  materials?: MaterialSource;
  cache?: GeometryCache;
}

function proxyPlacementGeometry(): THREE.BufferGeometry {
  const seat = new THREE.BoxGeometry(0.5, 0.12, 0.5);
  seat.translate(0, 0.44, 0);
  const back = new THREE.BoxGeometry(0.5, 0.5, 0.08);
  back.translate(0, 0.75, -0.21);
  const legs = new THREE.BoxGeometry(0.44, 0.44, 0.44);
  legs.translate(0, 0.22, 0);
  const merged = mergeSimple([seat, back, legs]);
  seat.dispose();
  back.dispose();
  legs.dispose();
  return ensureStandardAttributes(merged);
}

const triangleCount = (geometry: THREE.BufferGeometry): number => {
  const position = geometry.getAttribute("position");
  if (position === undefined) return 0;
  return (geometry.index === null ? position.count : geometry.index.count) / 3;
};

export function generateScene(doc: SceneDocument, options: GenerateOptions = {}): GeneratedScene {
  const includeContext = options.includeContext ?? true;
  const includeTerrain = options.includeTerrain ?? true;

  const materials = buildMaterials(doc, options.materials);
  const owned: THREE.BufferGeometry[] = [];
  const evaluator = new Evaluator();
  evaluator.useGroups = false;

  const root = new THREE.Group();
  root.name = `scene:${doc.id}`;
  const subject = new THREE.Group();
  subject.name = "subject";
  const context = new THREE.Group();
  context.name = "context";
  root.add(subject, context);

  const stats: SceneStats = {
    subject: { meshes: 0, triangles: 0 },
    context: { meshes: 0, triangles: 0 },
    instances: 0,
    get triangles() {
      return this.subject.triangles + this.context.triangles;
    },
  };

  const adopt = (
    group: THREE.Group,
    tier: TierStats,
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    name: string,
  ): THREE.Mesh => {
    owned.push(geometry);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    tier.meshes++;
    tier.triangles += triangleCount(geometry);
    return mesh;
  };

  const attach = (
    group: THREE.Group,
    tier: TierStats,
    geometry: THREE.BufferGeometry,
    materialId: string,
    name: string,
    options: { twoSided?: boolean } = {},
  ): THREE.Mesh => {
    const shared = resolveMaterial(materials, materialId);
    const material =
      options.twoSided !== true ? shared : Object.assign(shared.clone(), { side: THREE.DoubleSide, name: shared.name });
    const definition = doc.materials[materialId];
    const placed =
      material.map === null
        ? geometry
        : boxProjectUv(geometry, definition?.textureScale ?? 2, (definition?.textureRotation ?? 0) / 90);
    return adopt(group, tier, placed, material, name);
  };

  for (const level of doc.subject.levels) {
    const levelGroup = new THREE.Group();
    levelGroup.name = `level:${level.id}`;
    subject.add(levelGroup);

    for (const wall of level.walls) {
      const ends = wallEnds(wall, level.walls);
      const geometry =
        options.cache === undefined
          ? buildWall(wall, level, evaluator, ends)
          : options.cache.wall(wall, level, ends, () => buildWall(wall, level, evaluator, ends));
      attach(levelGroup, stats.subject, geometry, wall.material, `wall:${wall.id}`);
    }
    for (const slab of level.slabs) {
      const geometry = extrudePolygon(slab.polygon, level.elevation - slab.thickness, slab.thickness);
      attach(levelGroup, stats.subject, geometry, slab.material, `slab:${slab.id}`);
    }
    for (const room of level.rooms) {
      if (room.floor === undefined) continue;
      const floor = attach(levelGroup, stats.subject, buildFloor(room, level), room.floor, `floor:${room.id}`);
      floor.castShadow = false;
    }
  }

  for (const placement of doc.subject.placements) {
    const place = (geometry: THREE.BufferGeometry): THREE.BufferGeometry => {
      geometry.scale(placement.scale, placement.scale, placement.scale);
      const tilt = placement.rotationX ?? 0;
      if (tilt !== 0) geometry.rotateX(THREE.MathUtils.degToRad(tilt));
      geometry.rotateY(THREE.MathUtils.degToRad(placement.rotationY));
      return geometry.translate(...placement.position);
    };
    const parts = options.assets?.get(placement.asset)?.parts ?? [];
    if (parts.length === 0) {
      attach(
        subject,
        stats.subject,
        place(proxyPlacementGeometry()),
        doc.site.terrain.material,
        `placement:${placement.id}`,
      );
      continue;
    }
    const model = new THREE.Group();
    model.name = `placement:${placement.id}`;
    subject.add(model);
    parts.forEach((part, n) => {
      const mesh = adopt(
        model,
        stats.subject,
        place(part.geometry.clone()),
        part.material,
        `placement:${placement.id}:${n}`,
      );
      if (part.glazing === true) mesh.castShadow = false;
    });
  }

  for (const run of doc.subject.runs) {
    const { structure, climber } = buildRun(run);
    if (structure.length > 0) {
      attach(subject, stats.subject, mergeSimple(structure), run.material, `run:${run.id}`);
      for (const part of structure) part.dispose();
    }
    if (climber !== null && run.climber !== undefined && climber.transforms.length > 0) {
      const shared = resolveMaterial(materials, run.climber);
      const leafMaterial = Object.assign(shared.clone(), {
        side: THREE.DoubleSide,
        name: shared.name,
      });
      const mesh = new THREE.InstancedMesh(climber.geometry, leafMaterial, climber.transforms.length);
      mesh.name = `run:${run.id}:climber`;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      climber.transforms.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
      mesh.instanceMatrix.needsUpdate = true;
      owned.push(climber.geometry);
      subject.add(mesh);
      stats.subject.meshes++;
      stats.subject.triangles += triangleCount(climber.geometry) * climber.transforms.length;
    }
  }

  for (const fixture of doc.subject.fixtures ?? []) {
    const group = new THREE.Group();
    group.name = `fixture:${fixture.id}`;
    subject.add(group);
    const { body, finish, casts } = buildFixture(fixture);
    attach(group, stats.subject, body, fixture.material, `fixture:${fixture.id}:body`).castShadow = casts.body;
    if (finish !== null) {
      const name = `fixture:${fixture.id}:finish`;
      attach(group, stats.subject, finish, fixture.finish ?? fixture.material, name).castShadow = casts.finish;
    }
  }

  for (const roof of doc.subject.roofs) {
    try {
      attach(subject, stats.subject, buildRoof(roof), roof.material, `roof:${roof.id}`);
    } catch (error) {
      if (!(error instanceof UnsupportedRoofError)) throw error;
      // eslint-disable-next-line no-console -- the package has no logger; a skipped roof has to be heard
      console.warn(`[geometry] ${error.message}`);
    }
  }

  if (includeTerrain) {
    const ground = buildTerrain(doc.site.terrain.size, groundSlabs(doc.subject.levels));
    attach(context, stats.context, ground, doc.site.terrain.material, "terrain");
  }

  if (includeContext) {
    for (const field of doc.context.scatter) {
      // the rest fall through to the proxy below.
      const baked = new Map<string, ScatterInstance[]>();
      const unbaked: ScatterInstance[] = [];
      const all = scatterInstances(field);
      for (const instance of all) {
        if (options.assets?.impostor?.(instance.asset) === undefined) unbaked.push(instance);
        else baked.set(instance.asset, [...(baked.get(instance.asset) ?? []), instance]);
      }

      for (const [assetId, group] of baked) {
        const impostor = options.assets?.impostor?.(assetId);
        if (impostor === undefined) continue;
        const geometry = buildImpostorGeometry(group, impostor, field.height);
        const mesh = new THREE.Mesh(geometry, impostorMaterial(impostor));
        mesh.name = `scatter:${field.id}:${assetId}`;
        owned.push(geometry);
        context.add(mesh);
        stats.context.meshes++;
        stats.context.triangles += triangleCount(geometry);
        stats.instances += group.length;
      }

      if (unbaked.length === 0) continue;
      if (baked.size > 0) {
        const material = resolveMaterial(materials, field.material ?? doc.site.terrain.material);
        const { mesh } = buildScatterMesh(field, material, unbaked);
        owned.push(mesh.geometry);
        context.add(mesh);
        stats.context.meshes++;
        stats.context.triangles += triangleCount(mesh.geometry) * unbaked.length;
        stats.instances += unbaked.length;
        continue;
      }

      const material = resolveMaterial(materials, field.material ?? doc.site.terrain.material);
      const { mesh, instances } = buildScatterMesh(field, material);
      owned.push(mesh.geometry);
      context.add(mesh);
      stats.context.meshes++;
      stats.context.triangles += triangleCount(mesh.geometry) * instances.length;
      stats.instances += instances.length;
    }
    for (const mass of doc.context.masses) {
      attach(context, stats.context, buildMass(mass), mass.material, `mass:${mass.id}`);
    }
    for (const road of doc.context.roads) {
      attach(context, stats.context, buildRoad(road), road.material, `road:${road.id}`);
    }
    for (const paving of doc.context.paving) {
      attach(context, stats.context, buildPaving(paving), paving.material, `paving:${paving.id}`);
    }
  }

  return {
    root,
    subject,
    context,
    stats,
    dispose() {
      for (const geometry of owned) geometry.dispose();
      for (const material of materials.values()) material.dispose();
      owned.length = 0;
      materials.clear();
    },
  };
}
