import type { SceneDocument } from "../document.js";

export type Severity = "error" | "warning";

export interface LintFinding {
  rule: string;
  severity: Severity;
  path: string;
  message: string;
  entities: readonly string[];
}

export interface LintOptions {
  knownAssets?: ReadonlySet<string>;
  knownMaterials?: ReadonlySet<string>;
  minOpeningEdgeMargin?: number;
  maxScatterInstances?: number;
  scatterErrorMultiple?: number;
}

export interface ResolvedOptions {
  knownAssets: ReadonlySet<string> | undefined;
  knownMaterials: ReadonlySet<string> | undefined;
  minOpeningEdgeMargin: number;
  maxScatterInstances: number;
  scatterErrorMultiple: number;
}

export type RawFinding = Omit<LintFinding, "entities">;

export interface Rule {
  name: string;
  run(doc: SceneDocument, opts: ResolvedOptions): RawFinding[];
}

export const DEFAULTS = {
  minOpeningEdgeMargin: 0.25,
  maxScatterInstances: 4000,
  scatterErrorMultiple: 10,
} as const;
