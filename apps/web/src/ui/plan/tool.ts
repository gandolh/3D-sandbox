import type { Level, SceneDocument } from "@solstice/schema";
import type { ReactNode } from "react";
import type { ViewTransform } from "../../lib/plan-view.js";

export interface ToolPointer {
  world: [number, number];
  screen: [number, number];
  shift: boolean;
  target: Element | null;
}

export interface ToolContext {
  doc: SceneDocument;
  level: Level;
  view: ViewTransform;
  active: boolean;
}

export interface Tool {
  down?(p: ToolPointer): boolean;
  move?(p: ToolPointer): void;
  up?(p: ToolPointer): void;
  click?(p: ToolPointer): void;
  doubleClick?(p: ToolPointer): void;
  contextMenu?(p: ToolPointer): void;
  leave?(): void;
  overlay?: ReactNode | undefined;
  html?: ReactNode | undefined;
  preview?: Level | undefined;
  cursor: string;
}
