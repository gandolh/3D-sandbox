import { estimateScatterInstances } from "../../derive/scatter.js";
import { area } from "../../geometry.js";
import type { RawFinding, Rule } from "../types.js";

export const polygonsHaveArea: Rule = {
  name: "polygons-have-area",
  run(doc) {
    const out: RawFinding[] = [];
    const check = (poly: readonly (readonly [number, number])[], path: string, owner: string) => {
      if (area(poly) < 1e-3) {
        out.push({
          rule: "polygons-have-area",
          severity: "error",
          path,
          message: `${owner} has a zero-area polygon — check for duplicated or collinear points`,
        });
      }
    };

    doc.subject.levels.forEach((l, li) =>
      l.slabs.forEach((s, si) => check(s.polygon, `subject.levels[${li}].slabs[${si}]`, `slab "${s.id}"`)),
    );
    doc.context.masses.forEach((m, i) => check(m.footprint, `context.masses[${i}]`, `mass "${m.id}"`));
    doc.context.scatter.forEach((s, i) => check(s.area, `context.scatter[${i}]`, `scatter field "${s.id}"`));

    return out;
  },
};

export const scatterDensityIsSane: Rule = {
  name: "scatter-density-is-sane",
  run(doc, opts) {
    return doc.context.scatter.flatMap((field, i): RawFinding[] => {
      const { net, instances } = estimateScatterInstances(field);
      if (net < 1e-3) return [];

      if (instances <= opts.maxScatterInstances) return [];

      const ceiling = opts.maxScatterInstances * opts.scatterErrorMultiple;
      const over = instances > ceiling;
      const count = instances.toLocaleString("en-GB");
      const area = Math.round(net).toLocaleString("en-GB");
      return [
        {
          rule: "scatter-density-is-sane",
          severity: over ? "error" : "warning",
          path: `context.scatter[${i}]`,
          message: over
            ? `scatter field "${field.id}" yields about ${count} instances over ${area} m² — past the ${ceiling.toLocaleString("en-GB")} hard ceiling, ${opts.scatterErrorMultiple}× the budget. This is not a scene that renders slowly; it is a number no machine can draw`
            : `scatter field "${field.id}" yields about ${count} instances over ${area} m² — above the ${opts.maxScatterInstances.toLocaleString("en-GB")} budget, which will make the path tracer's BVH build unusable`,
        },
      ];
    });
  },
};

export const shotCameraIsValid: Rule = {
  name: "shot-camera-is-valid",
  run(doc) {
    return doc.shots.flatMap((shot, i): RawFinding[] => {
      const [px, py, pz] = shot.camera.position;
      const [tx, ty, tz] = shot.camera.target;
      const d = Math.hypot(tx - px, ty - py, tz - pz);
      if (d >= 1e-3) return [];
      return [
        {
          rule: "shot-camera-is-valid",
          severity: "error",
          path: `shots[${i}].camera`,
          message: `shot "${shot.id}" has its camera target at the camera position — there is no view direction`,
        },
      ];
    });
  },
};
