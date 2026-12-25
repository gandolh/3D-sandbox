import { type LintFinding, lintScene, SceneDocument, type SolarTime } from "@solstice/schema";
import { useSyncExternalStore } from "react";
import { DEFAULT_VIEW_MODE, isViewMode, type ViewMode } from "../engine/viewMode.js";
import { apiBase } from "../lib/api.js";
import type { ViewTransform } from "../lib/plan-view.js";
import { DEFAULT_SCENE_ID, SCENES } from "../scenes.js";

export type Theme = "dark" | "light";
export type ThemeChoice = Theme | "system";

export const DEFAULT_THEME: Theme = "dark";

const THEME_KEY = "solstice.theme";
const LEGACY_THEME_KEY = "theme";
const DARK_QUERY = "(prefers-color-scheme: dark)";

const isThemeChoice = (value: unknown): value is ThemeChoice =>
  value === "light" || value === "dark" || value === "system";

const readLegacyThemeChoice = (): ThemeChoice | null => {
  const value = localStorage.getItem(LEGACY_THEME_KEY);
  return isThemeChoice(value) ? value : null;
};

export function readThemeChoice(): ThemeChoice {
  try {
    const value = localStorage.getItem(THEME_KEY);
    if (isThemeChoice(value)) return value;
    const legacy = readLegacyThemeChoice();
    if (legacy === null) return DEFAULT_THEME;
    localStorage.setItem(THEME_KEY, legacy);
    return legacy;
  } catch {
    return DEFAULT_THEME;
  }
}

export function resolveTheme(choice: ThemeChoice): Theme {
  if (choice !== "system") return choice;
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return DEFAULT_THEME;
  return window.matchMedia(DARK_QUERY).matches ? "dark" : "light";
}

const VIEW_MODE_KEY = "solstice.viewMode";

export function readViewMode(): ViewMode {
  try {
    const value = localStorage.getItem(VIEW_MODE_KEY);
    return isViewMode(value) ? value : DEFAULT_VIEW_MODE;
  } catch {
    return DEFAULT_VIEW_MODE;
  }
}

export interface AppState {
  document: SceneDocument | null;
  /** The document as it was last loaded or saved. Another object in `document` means unsaved edits. */
  savedDocument: SceneDocument | null;
  /** Counts loads, so a save that ends after another load is ignored. */
  loadId: number;
  selection: string | null;
  findings: readonly LintFinding[];
  revision: number;
  showContext: boolean;
  showColliders: boolean;
  sceneId: string;
  shotId: string | null;
  playhead: number;
  playing: boolean;
  assetSizes: ReadonlyMap<string, readonly [number, number, number]>;
  themeChoice: ThemeChoice;
  theme: Theme;
  viewMode: ViewMode;
  /** False once the browser has refused the 3D view a WebGL context. Only a reload asks again. */
  webgl: boolean;
  status: string;
  loadError: string | null;
  alert: string | null;
  showPlan: boolean;
  planLevelId: string | null;
  planView: ViewTransform | null;
  planSheet: boolean;
  planPointer: readonly [number, number] | null;
  planTool: PlanTool;
  wallOptions: { thickness: number; height: number | null; material: string | null };
  openingOptions: { door: OpeningSizes; window: OpeningSizes };
  slabOptions: { thickness: number; material: string | null };
  rendering: boolean;
  undoStack: readonly HistoryStep[];
  redoStack: readonly HistoryStep[];
  scenes: readonly SceneEntry[];
  apiState: "checking" | "none" | "down" | "up";
  sceneMtime: number | null;
  dialog: SceneDialog | null;
}

export interface SceneEntry {
  id: string;
  title: string;
  hasBuilder: boolean;
  source: "api" | "bundled";
  /** The file is there and holds no scene, so there is nothing to open. */
  unreadable?: boolean;
}

export type SceneDialog =
  | { kind: "new-house"; copy: boolean; tool?: PlanTool; error?: string }
  | { kind: "builder"; tool: PlanTool }
  | { kind: "stale" }
  | { kind: "unsaved"; next: LeaveFor; error?: string }
  | { kind: "keys" };

/** Where the unsaved question leads once it is answered. */
export type LeaveFor = { kind: "open"; id: string } | { kind: "new-house" };

export type PlanTool = "select" | "wall" | "door" | "window" | "room" | "floor";

export interface OpeningSizes {
  width: number;
  height: number;
  sill: number;
}

export interface HistoryStep {
  document: SceneDocument;
  label: string;
}

export const HISTORY_LIMIT = 100;

let state: AppState = {
  document: null,
  savedDocument: null,
  loadId: 0,
  selection: null,
  findings: [],
  revision: 0,
  showContext: true,
  showColliders: false,
  sceneId: DEFAULT_SCENE_ID,
  shotId: null,
  playhead: 0,
  playing: false,
  assetSizes: new Map(),
  themeChoice: DEFAULT_THEME,
  theme: DEFAULT_THEME,
  viewMode: readViewMode(),
  webgl: true,
  status: "Loading…",
  loadError: null,
  alert: null,
  showPlan: false,
  planLevelId: null,
  planView: null,
  planSheet: false,
  planPointer: null,
  planTool: "select",
  wallOptions: { thickness: 0.24, height: null, material: null },
  openingOptions: {
    door: { width: 0.9, height: 2.1, sill: 0 },
    window: { width: 1.2, height: 1.2, sill: 0.9 },
  },
  slabOptions: { thickness: 0.25, material: null },
  rendering: false,
  undoStack: [],
  redoStack: [],
  scenes: SCENES.map((scene) => ({ id: scene.id, title: scene.title, hasBuilder: true, source: "bundled" })),
  apiState: apiBase() === "" ? "none" : "checking",
  sceneMtime: null,
  dialog: null,
};

let lastGroup: string | null = null;

const listeners = new Set<() => void>();
const emit = (): void => listeners.forEach((l) => l());

const set = (patch: Partial<AppState>): void => {
  state = { ...state, ...patch };
  emit();
};

export const getState = (): AppState => state;

export function useStore<T>(select: (s: AppState) => T): T {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => select(state),
    () => select(state),
  );
}

export function loadDocument(document: SceneDocument, sceneId?: string): void {
  lastGroup = null;
  set({
    document,
    savedDocument: document,
    loadId: state.loadId + 1,
    findings: lintScene(document),
    revision: state.revision + 1,
    selection: null,
    shotId: null,
    playhead: 0,
    playing: false,
    planLevelId: null,
    planView: null,
    wallOptions: { ...state.wallOptions, material: null },
    slabOptions: { ...state.slabOptions, material: null },
    undoStack: [],
    redoStack: [],
    ...(sceneId === undefined ? {} : { sceneId }),
    status: `${document.title} loaded`,
    alert: null,
    loadError: null,
  });
}

export const setLoadError = (loadError: string): void => {
  lastGroup = null;
  set({
    loadError,
    document: null,
    savedDocument: null,
    loadId: state.loadId + 1,
    undoStack: [],
    redoStack: [],
    findings: [],
    selection: null,
    status: loadError,
    alert: loadError,
  });
};

export const isUnsaved = (s: AppState): boolean => s.document !== s.savedDocument;

export function markSaved(savedDocument: SceneDocument): void {
  // Close the open group: a later edit folded into it would take the saved document out of the history.
  lastGroup = null;
  set({ savedDocument });
}

export const select = (selection: string | null): void => set({ selection });

let stopFollowingSystem: (() => void) | null = null;

export const setThemeChoice = (themeChoice: ThemeChoice, { persist = true }: { persist?: boolean } = {}): void => {
  stopFollowingSystem?.();
  stopFollowingSystem = null;
  if (persist) {
    try {
      localStorage.setItem(THEME_KEY, themeChoice);
    } catch {
      // Storage is blocked: the choice lasts until the tab closes.
    }
  }
  const apply = (): void => {
    const theme = resolveTheme(themeChoice);
    if (typeof document !== "undefined") document.documentElement.dataset.theme = theme;
    set({ themeChoice, theme });
  };
  apply();
  if (themeChoice === "system" && typeof window !== "undefined" && typeof window.matchMedia === "function") {
    const query = window.matchMedia(DARK_QUERY);
    query.addEventListener("change", apply);
    stopFollowingSystem = () => query.removeEventListener("change", apply);
  }
};

if (typeof document !== "undefined") setThemeChoice(readThemeChoice(), { persist: false });

export const setViewMode = (viewMode: ViewMode): void => {
  try {
    localStorage.setItem(VIEW_MODE_KEY, viewMode);
  } catch {
    // Storage is blocked: the choice lasts until the tab closes.
  }
  set({ viewMode });
};

export const setWebgl = (webgl: boolean): void => set({ webgl });

export const setShowColliders = (showColliders: boolean): void => set({ showColliders });

export const setShowContext = (showContext: boolean): void => set({ showContext, revision: state.revision + 1 });

export const setShowPlan = (showPlan: boolean): void => set({ showPlan });

export const setPlanLevelId = (planLevelId: string | null): void => set({ planLevelId });
export const setPlanView = (planView: ViewTransform | null): void => set({ planView });
export const setPlanSheet = (planSheet: boolean): void => set({ planSheet });
export const setPlanTool = (planTool: PlanTool): void => set({ planTool });

const drawingAllowed = new Set<string>();

export const allowDrawing = (sceneId: string): void => {
  drawingAllowed.add(sceneId);
};

export function pickTool(tool: PlanTool): void {
  const id = state.document?.id;
  const entry = state.scenes.find((s) => s.id === id);
  if (tool !== "select" && id !== undefined && entry?.hasBuilder === true && !drawingAllowed.has(id)) {
    set({ dialog: { kind: "builder", tool } });
    return;
  }
  set({ planTool: tool });
}

export const setDialog = (dialog: SceneDialog | null): void => set({ dialog });
export const setScenes = (scenes: readonly SceneEntry[], apiState: AppState["apiState"]): void =>
  set({ scenes, apiState });
export const setSceneMtime = (sceneMtime: number | null): void => set({ sceneMtime });
export const setWallOptions = (patch: Partial<AppState["wallOptions"]>): void =>
  set({ wallOptions: { ...state.wallOptions, ...patch } });
export const setOpeningOptions = (kind: "door" | "window", patch: Partial<OpeningSizes>): void =>
  set({ openingOptions: { ...state.openingOptions, [kind]: { ...state.openingOptions[kind], ...patch } } });
export const setSlabOptions = (patch: Partial<AppState["slabOptions"]>): void =>
  set({ slabOptions: { ...state.slabOptions, ...patch } });
export const setPlanPointer = (planPointer: readonly [number, number] | null): void => set({ planPointer });

export const setStatus = (status: string): void => set({ status, alert: null });

export const setAlert = (alert: string): void => set({ alert, status: alert });

export const setShotId = (shotId: string | null): void => set({ shotId });

export const setPlayhead = (playhead: number): void => set({ playhead });
export const setPlaying = (playing: boolean): void => set({ playing });

export const setRendering = (rendering: boolean): void => set({ rendering });

export const setAssetSizes = (assetSizes: ReadonlyMap<string, readonly [number, number, number]>): void =>
  set({ assetSizes });

export interface EditOptions {
  label?: string;
  group?: string;
}

/** `mutate` returns false when it changed nothing; the result says whether the document changed. */
export function editDocument(mutate: (draft: SceneDocument) => void | false, options: EditOptions = {}): boolean {
  const previous = state.document;
  if (previous === null) return false;
  const draft = structuredClone<SceneDocument>(previous);
  if (mutate(draft) === false) return false;

  const parsed = SceneDocument.safeParse(draft);
  if (!parsed.success) {
    set({ status: `Rejected: ${parsed.error.issues[0]?.message ?? "invalid edit"}` });
    return false;
  }

  const label = options.label ?? "Edit";
  const top = state.undoStack.at(-1);
  const folds = options.group !== undefined && options.group === lastGroup && top !== undefined;
  const undoStack = folds
    ? [...state.undoStack.slice(0, -1), { document: top.document, label }]
    : [...state.undoStack, { document: previous, label }].slice(-HISTORY_LIMIT);
  lastGroup = options.group ?? null;

  set({
    document: parsed.data,
    findings: lintScene(parsed.data),
    revision: state.revision + 1,
    undoStack,
    redoStack: [],
  });
  return true;
}

function hasId(node: unknown, id: string): boolean {
  if (Array.isArray(node)) return node.some((item) => hasId(item, id));
  if (node === null || typeof node !== "object") return false;
  if ((node as { id?: unknown }).id === id) return true;
  return Object.values(node).some((value) => hasId(value, id));
}

function restore(from: "undoStack" | "redoStack", to: "undoStack" | "redoStack", verb: "Undid" | "Redid"): void {
  const current = state.document;
  const step = state[from].at(-1);
  if (current === null || step === undefined || state.rendering) return;
  lastGroup = null;
  const selection = state.selection !== null && hasId(step.document.subject, state.selection) ? state.selection : null;
  set({
    document: step.document,
    findings: lintScene(step.document),
    revision: state.revision + 1,
    [from]: state[from].slice(0, -1),
    [to]: [...state[to], { document: current, label: step.label }],
    selection,
    status: `${verb}: ${step.label}`,
    alert: null,
  });
}

export const undo = (): void => restore("undoStack", "redoStack", "Undid");
export const redo = (): void => restore("redoStack", "undoStack", "Redid");

export const setSolar = (solar: SolarTime): void => {
  editDocument(
    (draft) => {
      draft.solar = solar;
    },
    { label: `Set the sun to ${solar.time}`, group: "solar" },
  );
};
