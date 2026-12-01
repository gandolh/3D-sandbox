import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { ASSET_ID, insideRoot } from "./paths.ts";

export class BakeTargetError extends Error {}

export function impostorDir(root: string, asset: string): string {
  if (!ASSET_ID.test(asset)) throw new BakeTargetError("asset must be <source>/<slug>");
  const dir = resolve(root, asset, "impostor");
  if (!insideRoot(root, dir)) throw new BakeTargetError("outside the assets root");
  return dir;
}

export async function writeImpostor(root: string, asset: string, atlas: Buffer, meta: string): Promise<string> {
  const dir = impostorDir(root, asset);
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, "atlas.png"), atlas);
  await writeFile(join(dir, "impostor.json"), `${meta}\n`);
  return dir;
}
