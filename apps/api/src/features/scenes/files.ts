import { type FileHandle, open, readdir, readFile, rename, rm, stat, unlink } from "node:fs/promises";
import { basename, join, resolve, sep } from "node:path";
import { loadScene, type SceneDocument, SceneValidationError, serializeScene } from "@solstice/schema";
import { SceneExistsError, SceneNotFoundError, StalePreconditionError, UnsafeIdError } from "./errors.js";

const SLUG = /^[A-Za-z][A-Za-z0-9_-]*$/;
const SUFFIX = ".scene.json";

function scenePath(scenesDir: string, id: string): string {
  if (!SLUG.test(id)) throw new UnsafeIdError(id);
  const full = resolve(scenesDir, `${id}${SUFFIX}`);
  const root = resolve(scenesDir);
  if (!full.startsWith(root + sep)) throw new UnsafeIdError(id);
  return full;
}

export const idFromFilename = (file: string): string => basename(file, SUFFIX);

export async function listSceneFiles(scenesDir: string): Promise<string[]> {
  try {
    const entries = await readdir(scenesDir);
    return entries.filter((f) => f.endsWith(SUFFIX)).sort();
  } catch {
    return [];
  }
}

export async function readSceneFile(scenesDir: string, id: string): Promise<SceneDocument> {
  const path = scenePath(scenesDir, id);
  let raw: string;
  try {
    raw = await readFile(path, "utf8");
  } catch {
    throw new SceneNotFoundError(id);
  }
  return loadScene(JSON.parse(raw) as unknown).document;
}

/**
 * A scene with the version of its file. The time is taken before the text: when the file changes in between, the version
 * is too old, and a Save that carries it is refused rather than written over the change.
 */
export async function readSceneVersion(
  scenesDir: string,
  id: string,
): Promise<{ document: SceneDocument; mtime: number }> {
  const mtime = await mtimeOrNull(scenePath(scenesDir, id));
  if (mtime === null) throw new SceneNotFoundError(id);
  return { document: await readSceneFile(scenesDir, id), mtime };
}

export interface WriteResult {
  document: SceneDocument;
  bytes: number;
  mtime: number;
}

/** What has to be in the place of the file that is written: the version the page knows, or no file for a new house. */
type Expected = number | "no file";

export async function writeSceneFile(
  scenesDir: string,
  id: string,
  input: unknown,
  expected?: Expected,
): Promise<WriteResult> {
  const path = scenePath(scenesDir, id);
  const { document } = loadScene(input);

  if (document.id !== id) {
    throw new SceneValidationError(id, [
      {
        rule: "id-matches-filename",
        severity: "error",
        path: "id",
        message: `document id "${document.id}" does not match the route id "${id}"`,
        entities: [],
      },
    ]);
  }

  // Once before the new text is written, which saves writing it for nothing, and once more when only the rename is left.
  const check = async (): Promise<void> => {
    if (expected !== undefined) await checkPlace(path, id, expected);
  };
  await check();
  const mtime = await writeAtomically(path, serializeScene(document), check);
  return { document, bytes: Buffer.byteLength(serializeScene(document)), mtime };
}

async function checkPlace(path: string, id: string, expected: Expected): Promise<void> {
  const current = await mtimeOrNull(path);
  if (expected === "no file") {
    if (current !== null) throw new SceneExistsError(id);
    return;
  }
  if (current === null) throw new SceneNotFoundError(id);
  if (Math.abs(current - expected) > 1) throw new StalePreconditionError(id, current);
}

/** Returns the time of the file it wrote. After the rename, the path may already hold somebody else's. */
async function writeAtomically(
  path: string,
  contents: string,
  checkBeforeRename: () => Promise<void>,
): Promise<number> {
  const temp = `${path}.${process.pid.toString(36)}${Date.now().toString(36)}.tmp`;
  let handle: FileHandle | undefined;
  let mtime: number;
  try {
    handle = await open(temp, "wx");
    await handle.writeFile(contents, "utf8");
    await handle.sync();
    mtime = (await handle.stat()).mtimeMs;
  } finally {
    await handle?.close();
  }
  try {
    await checkBeforeRename();
    await rename(temp, path);
  } catch (error) {
    await unlink(temp).catch(() => undefined);
    throw error;
  }
  return mtime;
}

const mtimeOrNull = async (path: string): Promise<number | null> => {
  try {
    return (await stat(path)).mtimeMs;
  } catch {
    return null;
  }
};

export async function deleteSceneFile(scenesDir: string, id: string): Promise<void> {
  const path = scenePath(scenesDir, id);
  try {
    await stat(path);
  } catch {
    throw new SceneNotFoundError(id);
  }
  await rm(path);
}

export const sceneMtime = async (scenesDir: string, id: string): Promise<number> =>
  (await stat(join(scenesDir, `${id}${SUFFIX}`))).mtimeMs;

export const sceneBytes = async (scenesDir: string, id: string): Promise<number> =>
  (await stat(join(scenesDir, `${id}${SUFFIX}`))).size;

export async function hasBuilder(scenesDir: string, id: string): Promise<boolean> {
  if (!SLUG.test(id)) return false;
  try {
    return (await stat(join(scenesDir, "src", `${id}.ts`))).isFile();
  } catch {
    return false;
  }
}
