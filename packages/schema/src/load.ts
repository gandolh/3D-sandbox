import type { z } from "zod";
import { SceneDocument } from "./document.js";
import { errorsOf, formatFinding, type LintFinding, type LintOptions, lintScene } from "./lint/index.js";

export class SceneValidationError extends Error {
  readonly findings: readonly LintFinding[];

  constructor(documentId: string, findings: readonly LintFinding[]) {
    const errors = errorsOf(findings);
    super(
      `Scene "${documentId}" has ${errors.length} error${errors.length === 1 ? "" : "s"}:\n` +
        findings.map((f) => `  ${formatFinding(f)}`).join("\n"),
    );
    this.name = "SceneValidationError";
    this.findings = findings;
  }
}

export interface LoadResult {
  document: SceneDocument;
  findings: readonly LintFinding[];
}

export function loadScene(input: unknown, options: LintOptions = {}): LoadResult {
  const parsed = SceneDocument.safeParse(input);
  if (!parsed.success) {
    throw new SceneValidationError("document", schemaFindings(parsed.error));
  }

  const document = parsed.data;
  const findings = lintScene(document, options);
  if (errorsOf(findings).length > 0) {
    throw new SceneValidationError(document.id, findings);
  }
  return { document, findings };
}

function schemaFindings(error: z.ZodError): LintFinding[] {
  return error.issues.map((issue) => ({
    rule: "schema",
    severity: "error" as const,
    path: issue.path.length === 0 ? "<root>" : issue.path.join("."),
    message: issue.message,
    entities: [],
  }));
}

export const serializeScene = (doc: SceneDocument): string => `${JSON.stringify(doc, null, 2)}\n`;
