import { Id, type SceneDocument, type SceneDocumentInput, serializeScene } from "@solstice/schema";

export function apiBase(): string {
  return typeof __API_BASE__ === "undefined" ? "" : __API_BASE__;
}

export interface ApiScene {
  id: string;
  title: string;
  hasBuilder: boolean;
}

/** What the API found in its folder: the scenes, and the ids of the files it could not read. */
interface SceneList {
  scenes: ApiScene[];
  unreadable: string[];
}

const LIST_TIMEOUT_MS = 1500;

export async function listScenes(): Promise<SceneList | null> {
  if (apiBase() === "") return null;
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), LIST_TIMEOUT_MS);
  try {
    const response = await fetch(`${apiBase()}/scenes`, { signal: abort.signal });
    if (!response.ok) return null;
    const body = (await response.json()) as { scenes?: unknown; unreadable?: unknown };
    if (!Array.isArray(body.scenes)) return null;
    const unreadable: unknown[] = Array.isArray(body.unreadable) ? body.unreadable : [];
    return {
      scenes: body.scenes
        .filter((s): s is Record<string, unknown> => typeof s === "object" && s !== null)
        .filter((s) => typeof s.id === "string")
        .map((s) => ({
          id: s.id as string,
          title: typeof s.title === "string" ? s.title : (s.id as string),
          hasBuilder: s.hasBuilder === true,
        })),
      unreadable: unreadable.filter((id): id is string => typeof id === "string"),
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

const mtimeOf = (response: Response): number | null => {
  const header = response.headers.get("x-scene-mtime");
  const value = header === null ? Number.NaN : Number(header);
  return Number.isFinite(value) ? value : null;
};

type Refusal =
  | { kind: "stale" }
  | { kind: "exists" }
  | { kind: "refused"; status: number; message: string }
  | { kind: "unreachable" };

type ReadOutcome = { kind: "read"; json: unknown; mtime: number | null } | { kind: "unreadable" } | Refusal;

export type WriteOutcome =
  { kind: "saved"; bytes: number; mtime: number | null } | { kind: "created"; mtime: number | null } | Refusal;

// The API's own failures are a 500. These three come from a proxy in front of it, Vite's included, when it is stopped.
const PROXY_ERRORS: readonly number[] = [502, 503, 504];

const refusal = async (response: Response): Promise<Refusal> => {
  if (PROXY_ERRORS.includes(response.status)) return { kind: "unreachable" };
  const body = (await response.json().catch(() => ({}))) as { error?: string; message?: string };
  if (response.status === 409 && body.error === "stale") return { kind: "stale" };
  if (response.status === 409 && body.error === "exists") return { kind: "exists" };
  return { kind: "refused", status: response.status, message: body.message ?? body.error ?? "" };
};

// What the API answers when the file is there and is not JSON (400), or is no valid scene (422).
const FILE_ERRORS: readonly number[] = [400, 422];

export async function readScene(id: string): Promise<ReadOutcome> {
  try {
    const response = await fetch(`${apiBase()}/scenes/${encodeURIComponent(id)}`);
    if (FILE_ERRORS.includes(response.status)) return { kind: "unreadable" };
    if (!response.ok) return await refusal(response);
    return { kind: "read", json: await response.json(), mtime: mtimeOf(response) };
  } catch {
    return { kind: "unreachable" };
  }
}

export async function saveScene(doc: SceneDocument, mtime: number | null): Promise<WriteOutcome> {
  try {
    const response = await fetch(`${apiBase()}/scenes/${encodeURIComponent(doc.id)}`, {
      method: "PUT",
      headers: {
        "content-type": "application/json",
        ...(mtime === null ? {} : { "x-scene-mtime": String(mtime) }),
      },
      body: serializeScene(doc),
    });
    if (!response.ok) return await refusal(response);
    const body = (await response.json().catch(() => ({}))) as { bytes?: number };
    return { kind: "saved", bytes: body.bytes ?? 0, mtime: mtimeOf(response) };
  } catch {
    return { kind: "unreachable" };
  }
}

/**
 * A new key for each press. A browser that sends the request again by itself sends the same one, so the API knows it.
 * `crypto.randomUUID` is missing on a page that is served over plain http from another address than localhost.
 */
const newKey = (): string =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");

export async function createScene(doc: SceneDocumentInput): Promise<WriteOutcome> {
  try {
    const response = await fetch(`${apiBase()}/scenes`, {
      method: "POST",
      headers: { "content-type": "application/json", "idempotency-key": newKey() },
      body: JSON.stringify(doc),
    });
    if (!response.ok) return await refusal(response);
    return { kind: "created", mtime: mtimeOf(response) };
  } catch {
    return { kind: "unreachable" };
  }
}

export function idFromTitle(title: string): string | null {
  const id = title
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64)
    .replace(/-+$/, "");
  return id !== "" && Id.safeParse(id).success ? id : null;
}

export function newHouseDocument(id: string, title: string, from: SceneDocument): SceneDocumentInput {
  return {
    schemaVersion: from.schemaVersion,
    id,
    title,
    site: from.site,
    solar: from.solar,
    materials: from.materials,
    subject: {
      levels: [{ id: "ground", name: "Ground floor", elevation: 0, height: 2.7, walls: [], slabs: [], rooms: [] }],
      roofs: [],
      placements: [],
      runs: [],
    },
    context: { paving: [], scatter: [], masses: [], roads: [] },
    shots: [],
  };
}
