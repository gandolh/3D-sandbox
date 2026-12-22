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
import { apiBase, createScene, idFromTitle, listScenes, newHouseDocument, readScene, saveScene } from "./api.js";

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
    if (read !== null) {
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

/** True when the open document was written, to the API or, in a build without one, as a download. */
export async function saveOpenScene(): Promise<boolean> {
  const { document: doc, sceneMtime, loadId } = getState();
  if (doc === null) return false;
  if (lintScene(doc).some((f) => f.severity === "error")) {
    setStatus("Not saved. The document has errors");
    return false;
  }
  if (apiBase() === "") {
    download(doc);
    markSaved(doc);
    setStatus("No API in this build. Downloaded instead");
    return true;
  }
  setStatus("Saving…");
  const outcome = await saveScene(doc, sceneMtime);
  switch (outcome.kind) {
    case "saved":
      // Another scene may have been loaded while this one was on its way.
      if (getState().loadId === loadId) {
        markSaved(doc);
        setSceneMtime(outcome.mtime);
      }
      setStatus(`Saved · ${outcome.bytes} bytes`);
      return true;
    case "stale":
      setAlert(`Not saved. ${doc.id}.scene.json changed on disk since it was opened`);
      setDialog({ kind: "stale" });
      return false;
    case "unreachable":
      download(doc);
      setStatus("The API is not answering. Downloaded instead");
      return false;
    default:
      setStatus(
        outcome.kind === "refused"
          ? `The API refused the save (${outcome.status})${outcome.message === "" ? "" : `: ${outcome.message}`}`
          : "The API refused the save",
      );
      return false;
  }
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
