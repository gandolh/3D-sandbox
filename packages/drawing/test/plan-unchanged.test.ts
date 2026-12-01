import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { SceneDocument } from "@solstice/schema";
import { describe, expect, it } from "vitest";
import { planSvg } from "../src/plan.js";

const scene = (id: string): SceneDocument =>
  SceneDocument.parse(
    JSON.parse(readFileSync(fileURLToPath(new URL(`../../../scenes/${id}.scene.json`, import.meta.url)), "utf8")),
  );

describe("the sheet is unchanged by the plan view's extraction", () => {
  for (const id of ["greenhollow", "elmsgate", "villa-carpathia"]) {
    const doc = scene(id);
    for (const level of doc.subject.levels) {
      it(`${id} · ${level.id}`, async () => {
        await expect(planSvg(doc, { levelId: level.id })).toMatchFileSnapshot(
          `./__snapshots__/plan-${id}-${level.id}.svg`,
        );
      });
    }
  }
});
