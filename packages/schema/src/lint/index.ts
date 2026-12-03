import type { SceneDocument } from "../document.js";
import { resolveEntities } from "./entities.js";
import { polygonsHaveArea, scatterDensityIsSane, shotCameraIsValid } from "./rules/context.js";
import { fixtureClearOfWalls, fixtureFinishIsDrawn, fixtureInARoom } from "./rules/fixtures.js";
import { uniqueIds } from "./rules/identity.js";
import { assetResolves, materialResolves, materialSlugResolves, materialsAreUsed } from "./rules/references.js";
import { roofCoversWalls } from "./rules/roofs.js";
import { roomsAreHabitable } from "./rules/rooms.js";
import { runIsWellFormed } from "./rules/runs.js";
import { openingFitsHeight, openingFitsWall, openingsDoNotOverlap, wallNotDegenerate } from "./rules/walls.js";
import { DEFAULTS, type LintFinding, type LintOptions, type Rule } from "./types.js";

export * from "./entities.js";
export * from "./types.js";

export const RULES: readonly Rule[] = [
  uniqueIds,
  wallNotDegenerate,
  openingFitsWall,
  openingFitsHeight,
  openingsDoNotOverlap,
  roofCoversWalls,
  roomsAreHabitable,
  fixtureInARoom,
  fixtureClearOfWalls,
  fixtureFinishIsDrawn,
  runIsWellFormed,
  polygonsHaveArea,
  materialResolves,
  assetResolves,
  materialSlugResolves,
  scatterDensityIsSane,
  shotCameraIsValid,
  materialsAreUsed,
];

export function lintScene(doc: SceneDocument, options: LintOptions = {}): LintFinding[] {
  const opts = {
    knownAssets: options.knownAssets,
    knownMaterials: options.knownMaterials,
    minOpeningEdgeMargin: options.minOpeningEdgeMargin ?? DEFAULTS.minOpeningEdgeMargin,
    maxScatterInstances: options.maxScatterInstances ?? DEFAULTS.maxScatterInstances,
    scatterErrorMultiple: options.scatterErrorMultiple ?? DEFAULTS.scatterErrorMultiple,
  };

  const findings: LintFinding[] = RULES.flatMap((rule) =>
    rule.run(doc, opts).map((finding) => ({
      ...finding,
      entities: resolveEntities(doc, finding.path),
    })),
  );
  return findings.sort((a, b) => Number(b.severity === "error") - Number(a.severity === "error"));
}

export const errorsOf = (findings: readonly LintFinding[]): LintFinding[] =>
  findings.filter((f) => f.severity === "error");

export const hasErrors = (findings: readonly LintFinding[]): boolean => findings.some((f) => f.severity === "error");

export const formatFinding = (f: LintFinding): string =>
  `${f.severity === "error" ? "✗" : "!"} ${f.path} [${f.rule}] ${f.message}`;
