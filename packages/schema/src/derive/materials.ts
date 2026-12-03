import type { SceneDocument } from "../document.js";

export interface MaterialReference {
  id: string;
  path: string;
  owner: string;
}

export function* materialReferences(doc: SceneDocument): Generator<MaterialReference> {
  yield { id: doc.site.terrain.material, path: "site.terrain", owner: "terrain" };

  for (const [li, level] of doc.subject.levels.entries()) {
    for (const [wi, wall] of level.walls.entries()) {
      const path = `subject.levels[${li}].walls[${wi}]`;
      yield { id: wall.material, path, owner: `wall "${wall.id}"` };
      for (const [oi, opening] of wall.openings.entries()) {
        if (opening.material !== undefined) {
          yield {
            id: opening.material,
            path: `${path}.openings[${oi}]`,
            owner: `opening "${opening.id}"`,
          };
        }
      }
    }
    for (const [si, slab] of level.slabs.entries()) {
      yield {
        id: slab.material,
        path: `subject.levels[${li}].slabs[${si}]`,
        owner: `slab "${slab.id}"`,
      };
    }
    for (const [ri, room] of level.rooms.entries()) {
      if (room.floor !== undefined) {
        yield { id: room.floor, path: `subject.levels[${li}].rooms[${ri}]`, owner: `floor of room "${room.name}"` };
      }
    }
  }

  for (const [i, fixture] of (doc.subject.fixtures ?? []).entries()) {
    const path = `subject.fixtures[${i}]`;
    yield { id: fixture.material, path, owner: `${fixture.kind} "${fixture.id}"` };
    if (fixture.finish !== undefined) {
      yield { id: fixture.finish, path: `${path}.finish`, owner: `finish on ${fixture.kind} "${fixture.id}"` };
    }
  }

  for (const [i, roof] of doc.subject.roofs.entries()) {
    yield { id: roof.material, path: `subject.roofs[${i}]`, owner: `roof "${roof.id}"` };
  }
  for (const [i, run] of doc.subject.runs.entries()) {
    yield { id: run.material, path: `subject.runs[${i}]`, owner: `${run.kind} "${run.id}"` };
    if (run.climber !== undefined) {
      yield {
        id: run.climber,
        path: `subject.runs[${i}].climber`,
        owner: `climber on ${run.kind} "${run.id}"`,
      };
    }
  }

  for (const [i, mass] of doc.context.masses.entries()) {
    yield { id: mass.material, path: `context.masses[${i}]`, owner: `mass "${mass.id}"` };
  }
  for (const [i, road] of doc.context.roads.entries()) {
    yield { id: road.material, path: `context.roads[${i}]`, owner: `road "${road.id}"` };
  }
  for (const [i, paving] of doc.context.paving.entries()) {
    yield { id: paving.material, path: `context.paving[${i}]`, owner: `paving "${paving.id}"` };
  }
  for (const [i, field] of doc.context.scatter.entries()) {
    if (field.material !== undefined) {
      yield { id: field.material, path: `context.scatter[${i}]`, owner: `scatter "${field.id}"` };
    }
  }
}
