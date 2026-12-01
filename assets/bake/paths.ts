import { resolve, sep } from "node:path";

export const ASSET_ID = /^[A-Za-z0-9][A-Za-z0-9_-]*\/[A-Za-z0-9][A-Za-z0-9_.-]*$/;

export function insideRoot(root: string, path: string): boolean {
  const full = resolve(path);
  const base = resolve(root);
  return full === base || full.startsWith(base + sep);
}
