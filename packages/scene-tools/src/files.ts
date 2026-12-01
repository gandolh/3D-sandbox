import { readFile } from "node:fs/promises";
import { planSvg } from "@solstice/drawing";
import { errorsOf, type LintFinding, loadScene, type SceneDocument, SceneValidationError } from "@solstice/schema";
import { sceneLintOptions } from "./lint-options.ts";

export interface Unreadable {
  kind: "unreadable";
  path: string;
  reason: string;
}

export interface Linted {
  kind: "linted";
  path: string;
  findings: readonly LintFinding[];
  errors: number;
  warnings: number;
  document?: SceneDocument;
}

export type SceneFileLint = Unreadable | Linted;

export async function lintSceneFile(path: string): Promise<SceneFileLint> {
  const read = await readJson(path);
  if (read.kind === "unreadable") return read;

  const { options } = await sceneLintOptions();
  try {
    const { document, findings } = loadScene(read.json, options);
    return linted(path, findings, document);
  } catch (error) {
    if (error instanceof SceneValidationError) return linted(path, error.findings);
    throw error;
  }
}

export interface Plan {
  kind: "plan";
  path: string;
  levelId: string;
  svg: string;
  findings: readonly LintFinding[];
}

export interface Refused {
  kind: "refused";
  path: string;
  reason: string;
  findings: readonly LintFinding[];
}

export type ScenePlan = Unreadable | Refused | Plan;

export async function planSceneFile(path: string, levelId?: string): Promise<ScenePlan> {
  const lint = await lintSceneFile(path);
  if (lint.kind === "unreadable") return lint;

  const { document, findings } = lint;
  if (document === undefined) {
    return {
      kind: "refused",
      path,
      reason: `${count(lint.errors, "lint error")}; fix ${lint.errors === 1 ? "it" : "them"} first`,
      findings,
    };
  }

  const levels = document.subject.levels;
  const level = levelId === undefined ? levels[0] : levels.find((l) => l.id === levelId);
  if (level === undefined) {
    const known = levels.map((l) => l.id).join(", ");
    return {
      kind: "refused",
      path,
      reason:
        levelId === undefined
          ? "the scene has no levels"
          : `the scene has no level "${levelId}"${known === "" ? "" : `; its levels are ${known}`}`,
      findings: [],
    };
  }
  if (level.walls.length === 0) {
    return { kind: "refused", path, reason: `level "${level.id}" has no walls to draw`, findings: [] };
  }

  return { kind: "plan", path, levelId: level.id, svg: planSvg(document, { levelId: level.id }), findings };
}

type Read = Unreadable | { kind: "json"; json: unknown };

async function readJson(path: string): Promise<Read> {
  let text: string;
  try {
    text = await readFile(path, "utf8");
  } catch (error) {
    return { kind: "unreadable", path, reason: readFailure(error) };
  }
  try {
    return { kind: "json", json: JSON.parse(text) as unknown };
  } catch (error) {
    return { kind: "unreadable", path, reason: `not JSON: ${(error as Error).message}` };
  }
}

function readFailure(error: unknown): string {
  const code = (error as NodeJS.ErrnoException).code;
  if (code === "ENOENT") return "no such file";
  if (code === "EISDIR") return "a directory, not a file";
  if (code === "EACCES") return "not allowed to read it";
  return `cannot read it: ${(error as Error).message}`;
}

function linted(path: string, findings: readonly LintFinding[], document?: SceneDocument): Linted {
  const errors = errorsOf(findings).length;
  return {
    kind: "linted",
    path,
    findings,
    errors,
    warnings: findings.length - errors,
    ...(document === undefined ? {} : { document }),
  };
}

const count = (n: number, noun: string): string => `${n} ${noun}${n === 1 ? "" : "s"}`;
