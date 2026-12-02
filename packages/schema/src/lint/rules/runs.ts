import { itemAt } from "../../item-at.js";
import { POST_WIDTH } from "../../derive/constants.js";
import type { RawFinding, Rule } from "../types.js";

const VERANDA_POST_MAX = 0.5;

export const runIsWellFormed: Rule = {
  name: "run-is-well-formed",
  run(doc) {
    const out: RawFinding[] = [];

    doc.subject.runs.forEach((run, i) => {
      const path = `subject.runs[${i}]`;
      let length = 0;
      for (let j = 1; j < run.path.length; j++) {
        const a = itemAt(run.path, j - 1);
        const b = itemAt(run.path, j);
        const step = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (step < 1e-3) {
          out.push({
            rule: "run-is-well-formed",
            severity: "error",
            path: `${path}.path[${j}]`,
            message: `${run.kind} "${run.id}" repeats the same point at index ${j} — a zero-length segment generates nothing`,
          });
        }
        length += step;
      }

      if (run.kind === "veranda" && (run.width < POST_WIDTH || run.width > VERANDA_POST_MAX)) {
        out.push({
          rule: "run-is-well-formed",
          severity: "error",
          path,
          message: `veranda "${run.id}" has posts ${run.width.toFixed(2)} m square — a veranda post is ${POST_WIDTH} m to ${VERANDA_POST_MAX} m across`,
        });
      }

      if (run.kind !== "hedge" && run.kind !== "fence" && run.kind !== "veranda" && run.width < POST_WIDTH) {
        out.push({
          rule: "run-is-well-formed",
          severity: "warning",
          path,
          message: `${run.kind} "${run.id}" is ${run.width.toFixed(2)} m wide, which is narrower than its own posts — both rows land in the same place`,
        });
      }

      if (run.kind !== "hedge" && run.spacing > length && length > 0) {
        out.push({
          rule: "run-is-well-formed",
          severity: "warning",
          path,
          message: `${run.kind} "${run.id}" has a post spacing of ${run.spacing} m over a ${length.toFixed(1)} m path — it will have posts only at its ends`,
        });
      }

      if (run.kind === "pergola" && run.height < 2) {
        out.push({
          rule: "run-is-well-formed",
          severity: "warning",
          path,
          message: `pergola "${run.id}" is ${run.height.toFixed(2)} m tall — you cannot walk under it`,
        });
      }

      if (run.climber !== undefined && run.kind !== "pergola") {
        out.push({
          rule: "run-is-well-formed",
          severity: "warning",
          path,
          message: `${run.kind} "${run.id}" has a climber, but only a pergola carries one — it will not be generated`,
        });
      }
    });

    return out;
  },
};
