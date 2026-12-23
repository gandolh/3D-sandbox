import { lintScene, type SceneDocument, SceneDocument as SceneSchema, serializeScene } from "@solstice/schema";
import { DEFAULT_SCENE_ID, SCENES, sceneById } from "../scenes.js";
import {
  getState,
  loadDocument,
  markSaved,
  type PlanTool,
  type SceneEntry,
  setAlert,
  setDialog,
  setLoadError,
  setPlanTool,
  setSceneMtime,
  setScenes,
  setShowPlan,
  setStatus,
} from "../state/store.js";
import {
  apiBase,
  createScene,
  idFromTitle,
  listScenes,
  newHouseDocument,
  readScene,
  saveScene,
  type WriteOutcome,
} from "./api.js";

const bundledEntries = (): SceneEntry[] =>
  SCENES.map((scene) => ({ id: scene.id, title: scene.title, hasBuilder: true, source: "bundled" }));

export async function refreshScenes(): Promise<void> {
  if (apiBase() === "") {
    setScenes(bundledEntries(), "none");
    return;
  }
  const listed = await listScenes();
  if (listed === null) {
    setScenes(bundledEntries(), "down");
    return;
  }
  const fromApi: SceneEntry[] = listed.map((s) => ({ ...s, source: "api" }));
  const ids = new Set(fromApi.map((s) => s.id));
  setScenes([...fromApi, ...bundledEntries().filter((s) => !ids.has(s.id))], "up");
}

export async function openScene(id: string): Promise<boolean> {
  const entry = getState().scenes.find((s) => s.id === id);
  if (entry?.source === "api") {
    setStatus(`Opening ${id}…`);
    const read = await readScene(id);
    if (read.kind === "read") {
      const parsed = SceneSchema.safeParse(read.json);
      if (!parsed.success) {
        setLoadError(`${id}.scene.json failed to parse: ${parsed.error.issues[0]?.message ?? "unknown"}`);
        return false;
      }
      loadDocument(parsed.data, id);
      setSceneMtime(read.mtime);
      return true;
    }
    if (sceneById(id) === undefined) {
      setLoadError(`The API did not return ${id}.scene.json`);
      return false;
    }
    setAlert(`The API did not return ${id}.scene.json. Opened the bundled copy`);
  }

  const scene = sceneById(id) ?? sceneById(DEFAULT_SCENE_ID);
  if (scene === undefined) {
    setLoadError("No scenes are bundled in this build");
    return false;
  }
  const parsed = SceneSchema.safeParse(scene.json);
  if (!parsed.success) {
    setLoadError(`${scene.title} failed to parse: ${parsed.error.issues[0]?.message ?? "unknown"}`);
    return false;
  }
  loadDocument(parsed.data, scene.id);
  setSceneMtime(null);
  return true;
}

function download(doc: SceneDocument): void {
  const blob = new Blob([serializeScene(doc)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${doc.id}.scene.json`;
  anchor.click();
  URL.revokeObjectURL(url);
}

/** The scene the file held when this page last read or wrote it. With no version, the file was never read. */
interface OnDisk {
  doc: SceneDocument | null;
  mtime: number | null;
}

interface Save {
  doc: SceneDocument;
  loadId: number;
  ended: Promise<{ saved: boolean; onDisk: OnDisk }>;
}

let lastSave: Save | null = null;

/**
 * True when the document open at the call was written, to the API or, in a build without one, as a download. Saves run
 * one at a time, each with the version the one before it brought back.
 */
export async function saveOpenScene(): Promise<boolean> {
  const { document: doc, savedDocument, sceneMtime, loadId } = getState();
  if (doc === null) return false;
  const before = lastSave;
  if (before?.doc === doc) return (await before.ended).saved;
  const save: Save = { doc, loadId, ended: write(doc, loadId, { doc: savedDocument, mtime: sceneMtime }, before) };
  lastSave = save;
  try {
    return (await save.ended).saved;
  } finally {
    if (lastSave === save) lastSave = null;
  }
}

async function write(doc: SceneDocument, loadId: number, opened: OnDisk, before: Save | null): Save["ended"] {
  let onDisk = opened;
  if (before !== null) {
    const end = await before.ended;
    if (before.loadId === loadId) onDisk = end.onDisk;
  }
  if (lintScene(doc).some((f) => f.severity === "error")) {
    setStatus("Not saved. The document has errors");
    return { saved: false, onDisk };
  }
  if (apiBase() === "") {
    download(doc);
    markSaved(doc);
    setStatus("No API in this build. Downloaded instead");
    return { saved: true, onDisk };
  }
  setStatus("Saving…");
  const outcome = onDisk.mtime === null ? await saveUnread(doc, onDisk.doc) : await saveScene(doc, onDisk.mtime);
  // Another scene may have been loaded while this one was on its way.
  const isOpen = getState().loadId === loadId;
  switch (outcome.kind) {
    case "saved":
      if (isOpen) {
        markSaved(doc);
        setSceneMtime(outcome.mtime);
      }
      setStatus(`Saved · ${outcome.bytes} bytes`);
      return { saved: true, onDisk: { doc, mtime: outcome.mtime } };
    case "stale":
      setAlert(`Not saved. ${doc.id}.scene.json changed on disk since it was opened`);
      if (isOpen) setDialog({ kind: "stale" });
      break;
    case "unreachable":
      download(doc);
      setStatus("The API is not answering. Downloaded instead");
      break;
    default: {
      const what = isOpen ? "the save" : `the save of ${doc.id}.scene.json`;
      setStatus(
        outcome.kind === "refused"
          ? `The API refused ${what} (${outcome.status})${outcome.message === "" ? "" : `: ${outcome.message}`}`
          : `The API refused ${what}`,
      );
    }
  }
  return { saved: false, onDisk };
}

/** Saves over a file this page never read, once the file turns out to hold the scene the page opened. */
async function saveUnread(doc: SceneDocument, opened: SceneDocument | null): Promise<WriteOutcome> {
  await refreshScenes();
  if (getState().apiState !== "up") return { kind: "unreachable" };
  const read = await readScene(doc.id);
  if (read.kind === "unreadable") return { kind: "stale" };
  if (read.kind !== "read") return read;
  const file = SceneSchema.safeParse(read.json);
  const same = file.success && opened !== null && serializeScene(file.data) === serializeScene(opened);
  return same ? saveScene(doc, read.mtime) : { kind: "stale" };
}

export async function createHouse(title: string, options: { copy: boolean; tool?: PlanTool }): Promise<string | null> {
  const from = getState().document;
  if (from === null) return "There is no open scene to start from";
  const id = idFromTitle(title);
  if (id === null) return "Give it a title that starts with a letter";
  const doc = options.copy ? { ...from, id, title: title.trim() } : newHouseDocument(id, title.trim(), from);
  const outcome = await createScene(doc);
  if (outcome.kind === "exists") return `There is already a scene called ${id}. Choose another title.`;
  if (outcome.kind === "unreachable") return "The API is not answering, so nothing was created";
  if (outcome.kind === "refused")
    return `The API refused it (${outcome.status})${outcome.message ? `: ${outcome.message}` : ""}`;
  await refreshScenes();
  if (!(await openScene(id))) return `Created ${id}.scene.json, but could not open it`;
  setDialog(null);
  setShowPlan(true);
  setPlanTool(options.tool ?? "wall");
  setStatus(`${title.trim()} created as ${id}.scene.json`);
  return null;
}
