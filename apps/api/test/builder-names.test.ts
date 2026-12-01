import { readdir } from "node:fs/promises";
import { basename } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";

const SRC = fileURLToPath(new URL("../../../scenes/src/", import.meta.url));

describe("every scene builder is named for the document it builds", async () => {
  const builders = (await readdir(SRC)).filter((f) => f.endsWith(".ts")).sort();

  it("finds the builders", () => {
    expect(builders.length).toBeGreaterThanOrEqual(3);
  });

  for (const file of builders) {
    it(`${file}`, async () => {
      const mod = (await import(pathToFileURL(`${SRC}${file}`).href)) as { default?: { id?: unknown } };
      expect(mod.default?.id).toBe(basename(file, ".ts"));
    });
  }
});
