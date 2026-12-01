import type { RawFinding, Rule } from "../types.js";

export const uniqueIds: Rule = {
  name: "unique-ids",
  run(doc) {
    const seen = new Map<string, string>();
    const out: RawFinding[] = [];

    const claim = (id: string, path: string): void => {
      const prior = seen.get(id);
      if (prior === undefined) {
        seen.set(id, path);
        return;
      }
      out.push({
        rule: "unique-ids",
        severity: "error",
        path,
        message: `id "${id}" is already used at ${prior}`,
      });
    };

    const walk = (value: unknown, path: string): void => {
      if (Array.isArray(value)) {
        value.forEach((item, i) => walk(item, `${path}[${i}]`));
        return;
      }
      if (value === null || typeof value !== "object") return;
      const entity = value as Record<string, unknown>;
      if (path !== "" && typeof entity.id === "string") claim(entity.id, path);
      for (const [key, child] of Object.entries(entity)) walk(child, path === "" ? key : `${path}.${key}`);
    };
    walk(doc, "");

    return out;
  },
};
