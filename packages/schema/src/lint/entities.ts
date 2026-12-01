import type { SceneDocument } from "../document.js";

const SEGMENT = /([A-Za-z_][A-Za-z0-9_]*)|\[(\d+)\]/g;

export function resolveEntities(doc: SceneDocument, path: string): string[] {
  const ids: string[] = [];
  let node: unknown = doc;

  for (const match of path.matchAll(SEGMENT)) {
    const key = match[1] ?? match[2];
    if (key === undefined || node === null || typeof node !== "object") return ids;

    node = (node as Record<string, unknown>)[key];
    if (node === null || typeof node !== "object") return ids;

    const id = (node as { id?: unknown }).id;
    if (typeof id === "string" && !ids.includes(id)) ids.push(id);
  }

  return ids;
}
