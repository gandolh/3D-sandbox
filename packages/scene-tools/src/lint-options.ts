import { knownAssets } from "../../../assets/manifest.ts";
import verified from "../../../assets/verified.json" with { type: "json" };

export interface SceneLintOptions {
  options: { knownAssets: ReadonlySet<string>; knownMaterials: ReadonlySet<string> };
  downloaded: number;
  verified: number;
}

export async function sceneLintOptions(): Promise<SceneLintOptions> {
  const downloaded = await knownAssets();
  return {
    options: {
      knownAssets: new Set([...verified.assets, ...downloaded]),
      knownMaterials: new Set([...verified.materials, ...downloaded]),
    },
    downloaded: downloaded.size,
    verified: verified.assets.length,
  };
}
