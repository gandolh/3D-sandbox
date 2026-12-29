import {
  lintScene,
  type SceneDocument,
  type SceneDocumentInput,
  SceneDocument as SceneSchema,
  serializeScene,
} from "@solstice/schema";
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
  const fromApi: SceneEntry[] = listed.scenes.map((s) => ({ ...s, source: "api" }));
  const ids = new Set(fromApi.map((s) => s.id));
  const readable = [...fromApi, ...bundledEntries().filter((s) => !ids.has(s.id))];
  // A bundled scene has a copy to open, so it keeps its one row when its file is faulty.
  const unreadable: SceneEntry[] = listed.unreadable
    .filter((id) => !readable.some((s) => s.id === id))
    .map((id) => ({ id, title: id, hasBuilder: false, source: "api", unreadable: true }));
  setScenes([...readable, ...unreadable], "up");
}

export async function openScene(id: string): Promise<boolean> {
  const { scenes, apiState } = getState();
  const listed = scenes.find((s) => s.id === id)?.source === "api";
  const copy = sceneById(id);
  let copyInstead = false;
  // The API lists the files that were good when it started, so it is asked for a bundled scene too.
  if (listed || (apiState === "up" && copy !== undefined)) {
    setStatus(`Opening ${id}…`);
    const read = await readScene(id);
    if (read.kind === "read") {
      const parsed = SceneSchema.safeParse(read.json);
      if (parsed.success) {
        loadDocument(parsed.data, id);
        setSceneMtime(read.mtime);
        unansweredHouses.delete(id);
        return true;
      }
      if (copy === undefined) {
        setLoadError(`${id}.scene.json failed to parse: ${parsed.error.issues[0]?.message ?? "unknown"}`);
        return false;
      }
    }
    if (copy === undefined) {
      setLoadError(`The API did not return ${id}.scene.json`);
      return false;
    }
    // With a 404 there is no file, and nothing is wrong.
    copyInstead = !(read.kind === "refused" && read.status === 404);
  }

  const scene = copy ?? sceneById(DEFAULT_SCENE_ID);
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
  if (copyInstead) setAlert(`The API did not return ${id}.scene.json. Opened the bundled copy`);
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

/** What this page sent since the scene was opened, and got no good answer for. The file may hold any of it. */
let unanswered: { loadId: number; docs: SceneDocument[] } = { loadId: 0, docs: [] };

const unansweredOf = (loadId: number): SceneDocument[] => (unanswered.loadId === loadId ? unanswered.docs : []);

/** The ids of the new houses this page sent and got no good answer for. Opening such a house takes its id out. */
const unansweredHouses = new Set<string>();

/** No good answer: none at all, or a failure of the API's own, which can come after it wrote the file. */
const mayBeWritten = (outcome: WriteOutcome): boolean =>
  outcome.kind === "unreachable" || (outcome.kind === "refused" && outcome.status >= 500);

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

const HAS_ERRORS = "Not saved. The document has errors";

async function write(doc: SceneDocument, loadId: number, opened: OnDisk, before: Save | null): Save["ended"] {
  const hasErrors = lintScene(doc).some((f) => f.severity === "error");
  if (hasErrors) setStatus(HAS_ERRORS);
  let onDisk = opened;
  if (before !== null) {
    const end = await before.ended;
    if (before.loadId === loadId) onDisk = end.onDisk;
  }
  if (hasErrors) {
    // The save before this one wrote its own line. Another scene may be open by now.
    if (getState().loadId === loadId) setStatus(HAS_ERRORS);
    return { saved: false, onDisk };
  }
  if (apiBase() === "") {
    download(doc);
    markSaved(doc);
    setStatus("No API in this build. Downloaded instead");
    return { saved: true, onDisk };
  }
  setStatus("Saving…");
  const answer =
    onDisk.mtime === null ? await saveUnread(doc, loadId, onDisk.doc) : await saveRead(doc, loadId, onDisk.mtime);
  const outcome = answer.kind === "stale" ? ((await savedBefore(doc, loadId)) ?? answer) : answer;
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

async function send(doc: SceneDocument, loadId: number, mtime: number | null): Promise<WriteOutcome> {
  const outcome = await saveScene(doc, mtime);
  if (outcome.kind === "saved") unanswered = { loadId, docs: [] };
  if (mayBeWritten(outcome)) {
    unanswered = { loadId, docs: [...unansweredOf(loadId).filter((sent) => sent !== doc), doc] };
  }
  return outcome;
}

/** Saves with the version this page knows. A change on disk may be a write of its own whose answer was lost. */
async function saveRead(doc: SceneDocument, loadId: number, mtime: number): Promise<WriteOutcome> {
  const outcome = await send(doc, loadId, mtime);
  const sent = unansweredOf(loadId);
  return outcome.kind === "stale" && sent.length > 0 ? saveOver(doc, loadId, sent) : outcome;
}

async function saveUnread(doc: SceneDocument, loadId: number, opened: SceneDocument | null): Promise<WriteOutcome> {
  await refreshScenes();
  if (getState().apiState !== "up") return { kind: "unreachable" };
  return saveOver(doc, loadId, [...(opened === null ? [] : [opened]), ...unansweredOf(loadId)]);
}

/** Reads the file, and saves over it only if it holds one of the scenes this page opened or sent. */
async function saveOver(doc: SceneDocument, loadId: number, own: SceneDocument[]): Promise<WriteOutcome> {
  const read = await readScene(doc.id);
  if (read.kind === "unreadable") return { kind: "stale" };
  if (read.kind !== "read") return read;
  const file = SceneSchema.safeParse(read.json);
  if (!file.success) return { kind: "stale" };
  const onDisk = serializeScene(file.data);
  return own.some((scene) => serializeScene(scene) === onDisk) ? send(doc, loadId, read.mtime) : { kind: "stale" };
}

/**
 * What a good answer to this Save would have said, when the file holds its text. A browser may send a request again by
 * itself, and then the page gets only the answer to the second one, which finds the file changed by the first.
 */
async function savedBefore(doc: SceneDocument, loadId: number): Promise<WriteOutcome | null> {
  const read = await readScene(doc.id);
  if (read.kind !== "read") return null;
  const file = SceneSchema.safeParse(read.json);
  const text = serializeScene(doc);
  if (!file.success || serializeScene(file.data) !== text) return null;
  unanswered = { loadId, docs: [] };
  return { kind: "saved", bytes: new TextEncoder().encode(text).length, mtime: read.mtime };
}

/** True when the file holds exactly the house this page is making, so an earlier press made it. */
async function holdsHouse(id: string, house: SceneDocumentInput): Promise<boolean> {
  const read = await readScene(id);
  if (read.kind !== "read") return false;
  const file = SceneSchema.safeParse(read.json);
  const sent = SceneSchema.safeParse(house);
  return file.success && sent.success && serializeScene(file.data) === serializeScene(sent.data);
}

export async function createHouse(title: string, options: { copy: boolean; tool?: PlanTool }): Promise<string | null> {
  const from = getState().document;
  if (from === null) return "There is no open scene to start from";
  const id = idFromTitle(title);
  if (id === null) return "Give it a title that starts with a letter";
  const doc = options.copy ? { ...from, id, title: title.trim() } : newHouseDocument(id, title.trim(), from);
  const outcome = await createScene(doc);
  if (mayBeWritten(outcome)) unansweredHouses.add(id);
  const madeBefore = outcome.kind === "exists" && unansweredHouses.has(id) && (await holdsHouse(id, doc));
  if (outcome.kind === "exists" && !madeBefore) return `There is already a scene called ${id}. Choose another title.`;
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
