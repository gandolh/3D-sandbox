import type { Run } from "../document.js";
import type { Plan } from "../geometry.js";
import { itemAt } from "../item-at.js";

export interface RunPost {
  centre: Plan;
  direction: Plan;
}

export function verandaBays(length: number, spacing: number): number {
  return Math.max(1, Math.round(length / spacing));
}

export function verandaPosts(run: Pick<Run, "path" | "spacing">): RunPost[] {
  const out: RunPost[] = [];
  let first = true;
  for (let k = 1; k < run.path.length; k++) {
    const from = itemAt(run.path, k - 1);
    const to = itemAt(run.path, k);
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    if (length < 1e-6) continue;
    const direction: Plan = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
    const bays = verandaBays(length, run.spacing);
    const step = length / bays;
    for (let i = first ? 0 : 1; i <= bays; i++) {
      const u = (i * step) / length;
      out.push({ centre: [from[0] + (to[0] - from[0]) * u, from[1] + (to[1] - from[1]) * u], direction });
    }
    first = false;
  }
  return out;
}
