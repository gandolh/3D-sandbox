import { lintScene, SceneDocument, serializeScene } from "@solstice/schema";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../src/App.jsx";
import { idFromTitle, newHouseDocument } from "../src/lib/api.js";
import { createHouse, openScene, refreshScenes, saveOpenScene } from "../src/lib/scene-source.js";
import { SCENES, sceneById } from "../src/scenes.js";
import {
  editDocument,
  getState,
  isUnsaved,
  loadDocument,
  pickTool,
  setAlert,
  setDialog,
  setPlanTool,
  setScenes,
} from "../src/state/store.js";
import { SceneDialogs } from "../src/ui/SceneDialogs.jsx";
import { Toolbar } from "../src/ui/Toolbar.jsx";

const assets = vi.hoisted(() => ({ arrive: (): void => undefined }));

/** One model with a size, which arrives when a test says so. */
vi.mock("../src/engine/AssetLoader.js", () => ({
  assetsNamedBy: () => [],
  AssetLoader: class {
    load = () =>
      new Promise((resolve) => {
        assets.arrive = () => resolve({ count: 1, sizes: new Map([["polyhaven/a-chair", [1, 1, 1]]]) });
      });
  },
}));

const bundled = (id: string): SceneDocument => SceneDocument.parse(sceneById(id)!.json);

interface FakeFile {
  json: unknown;
  mtime: number;
  hasBuilder: boolean;
  /** The API's own answer to a read of a file that holds no scene. */
  unreadable?: { status: number; error: string };
  /** A file that was mended or added after the API made its list. */
  unlisted?: boolean;
}

/**
 * How the answer to a PUT or a POST that was carried out is lost: the connection closes, a proxy speaks for the API, or
 * the API itself fails after it wrote the file.
 */
type Lost = "failed request" | "502" | "500";

function fakeApi(files: Record<string, FakeFile>) {
  const answers: { PUT?: number; POST?: number } = {};
  let held: Promise<void> | null = null;
  const lost: Lost[] = [];
  const lostPosts: Lost[] = [];
  const twice = { PUT: false, POST: false };
  let knowsKeys = true;
  const keys: (string | null)[] = [];
  /** The houses this API made, by the key they were sent with and their id. */
  const made = new Map<string, unknown>();
  const answered = (loss: Lost | undefined, answer: Response): Response => {
    if (loss === "failed request") throw new TypeError("Failed to fetch");
    return loss === undefined ? answer : new Response("", { status: Number(loss) });
  };
  let knowsUnreadable = true;
  let late = false;
  let land = (): void => undefined;
  let beforeNextPut = (): void => undefined;
  const calls: { method: string; url: string; mtime: string | null }[] = [];
  const reply = (status: number, body: unknown, mtime?: number): Response =>
    new Response(JSON.stringify(body), {
      status,
      headers: {
        "content-type": "application/json",
        ...(mtime === undefined ? {} : { "x-scene-mtime": String(mtime) }),
      },
    });
  const fetch = vi.fn(async (url: string, init: RequestInit = {}) => {
    const method = init.method ?? "GET";
    const headers = new Headers(init.headers);
    calls.push({ method, url, mtime: headers.get("x-scene-mtime") });
    if (method === "PUT") {
      const run = beforeNextPut;
      beforeNextPut = () => undefined;
      run();
      if (late) {
        late = false;
        land = () => void handle(method, url, headers, init);
        throw new TypeError("Failed to fetch");
      }
    }
    if (method === "POST") keys.push(headers.get("idempotency-key"));
    if ((method === "PUT" || method === "POST") && twice[method]) {
      twice[method] = false;
      handle(method, url, headers, init);
    }
    const answer = handle(method, url, headers, init);
    if (method === "POST") return answered(lostPosts.shift(), answer);
    if (method !== "PUT") return answer;
    const loss = lost.shift();
    const until = held;
    held = null;
    await until;
    return answered(loss, answer);
  });
  const handle = (method: string, url: string, headers: Headers, init: RequestInit): Response => {
    if ((method === "PUT" || method === "POST") && answers[method] !== undefined) {
      return new Response("", { status: answers[method] });
    }
    if (method === "GET" && url === "/api/scenes") {
      const unreadable = Object.keys(files).filter((id) => files[id]?.unreadable !== undefined);
      return reply(200, {
        ...(knowsUnreadable ? { unreadable } : {}),
        scenes: Object.entries(files)
          .filter(([, f]) => f.unreadable === undefined && f.unlisted !== true)
          .map(([id, f]) => ({ id, title: id, hasBuilder: f.hasBuilder })),
      });
    }
    const id = decodeURIComponent(url.replace("/api/scenes/", ""));
    if (method === "GET") {
      const file = files[id];
      if (file === undefined) return reply(404, { error: "not_found" });
      if (file.unreadable !== undefined) return reply(file.unreadable.status, { error: file.unreadable.error });
      return reply(200, file.json, file.mtime);
    }
    if (method === "POST") {
      const doc = JSON.parse(String(init.body)) as { id: string };
      const key = headers.get("idempotency-key");
      const known = key === null || !knowsKeys ? undefined : made.get(`${key} ${doc.id}`);
      if (known !== undefined) return reply(201, known, 1000);
      if (files[doc.id] !== undefined) return reply(409, { error: "exists" });
      files[doc.id] = { json: doc, mtime: 1000, hasBuilder: false };
      made.set(`${key} ${doc.id}`, doc);
      return reply(201, doc, 1000);
    }
    if (method === "PUT") {
      const file = files[id];
      if (file === undefined) return reply(404, { error: "not_found" });
      const expected = headers.get("x-scene-mtime");
      if (expected !== null && Number(expected) !== file.mtime) return reply(409, { error: "stale" });
      file.json = JSON.parse(String(init.body));
      file.mtime += 1;
      return reply(200, { ok: true, id, bytes: String(init.body).length }, file.mtime);
    }
    return reply(405, {});
  };
  vi.stubGlobal("fetch", fetch);
  return {
    files,
    calls,
    fetch,
    /** What PUT and POST answer instead, with no body, as Vite's proxy does for a stopped API. */
    answers,
    puts: () => calls.filter((c) => c.method === "PUT"),
    /** The key each POST of the page carried. */
    keys,
    /** The browser sends the next PUT or POST a second time by itself, and the page gets only the second answer. */
    sendTwice: (method: "PUT" | "POST"): void => {
      twice[method] = true;
    },
    /** Answers as an API does that never heard of the keys, or was started again since. */
    forgetKeys: (): void => {
      knowsKeys = false;
    },
    /** The next PUT is carried out, and its answer waits until the returned function is called. */
    holdPut: (): (() => void) => {
      let answer = (): void => undefined;
      held = new Promise((resolve) => {
        answer = resolve;
      });
      return () => answer();
    },
    /** The next PUT is carried out, and the page never gets its answer. A second call is about the PUT after it. */
    losePut: (how: Lost): void => {
      lost.push(how);
    },
    /** The same for the next POST. */
    losePost: (how: Lost): void => {
      lostPosts.push(how);
    },
    /** The next PUT fails for the page, and reaches the API only when the returned function is called. */
    delayPut: (): (() => void) => {
      late = true;
      return () => land();
    },
    /** Answers as an API did that did not yet name the files it cannot read. */
    listScenesOnly: (): void => {
      knowsUnreadable = false;
    },
    /** Runs once, after the page has sent its next PUT and before the API takes it. */
    beforePut: (run: () => void): void => {
      beforeNextPut = run;
    },
  };
}

function watchDownloads(): string[] {
  const names: string[] = [];
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
    names.push(this.download);
  });
  return names;
}

const retitle = (title: string): void =>
  act(() => {
    editDocument(
      (draft) => {
        draft.title = title;
      },
      { label: "Retitle" },
    );
  });
const titleOf = (file: FakeFile | undefined): string => (file?.json as { title: string }).title;

const twoScenes = () => ({
  greenhollow: { json: sceneById("greenhollow")!.json, mtime: 42, hasBuilder: true },
  "test-cottage": { json: { ...bundled("greenhollow"), id: "test-cottage" }, mtime: 7, hasBuilder: false },
});

const startEditor = async (): Promise<void> => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  loadDocument(bundled("greenhollow"), "greenhollow");
  const { loadId } = getState();
  render(<App />);
  await vi.waitFor(() => expect(getState().loadId).toBeGreaterThan(loadId));
};
/** The whole editor with Greenhollow open, from the API or as the bundled copy, and one edit made. */
const openEditor = async (sceneMtime: number | null): Promise<void> => {
  await startEditor();
  expect(getState().sceneMtime).toBe(sceneMtime);
  retitle("Edited");
};
const footer = (): string | null | undefined => document.querySelector("footer > span")?.textContent;

beforeEach(() => {
  vi.stubGlobal("__API_BASE__", "/api");
  setDialog(null);
  setPlanTool("select");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("titles and new documents", () => {
  it("derives an id from a title", () => {
    expect(idFromTitle("Test Cottage")).toBe("test-cottage");
    expect(idFromTitle("  Căsuța de la Munte! ")).toBe("casuta-de-la-munte");
    expect(idFromTitle("2nd Cottage")).toBeNull();
    expect(idFromTitle("   ")).toBeNull();
  });

  it("makes a minimal house that parses and has no errors", () => {
    const from = bundled("greenhollow");
    const doc = SceneDocument.parse(newHouseDocument("test-cottage", "Test Cottage", from));
    expect(doc.subject.levels).toEqual([
      { id: "ground", name: "Ground floor", elevation: 0, height: 2.7, walls: [], slabs: [], rooms: [] },
    ]);
    expect(doc.site).toEqual(from.site);
    expect(doc.solar).toEqual(from.solar);
    expect(doc.materials).toEqual(from.materials);
    expect(doc.context.scatter).toEqual([]);
    expect(doc.shots).toEqual([]);
    expect(lintScene(doc).filter((f) => f.severity === "error")).toEqual([]);
  });
});

describe("the picker reads the API", () => {
  it("lists the API's scenes, with the bundled ones filling in, the API's copy winning", async () => {
    fakeApi({
      greenhollow: { json: sceneById("greenhollow")!.json, mtime: 5, hasBuilder: true },
      "test-cottage": { json: {}, mtime: 7, hasBuilder: false },
    });
    await refreshScenes();
    expect(getState().apiState).toBe("up");
    expect(getState().scenes.map((s) => [s.id, s.source, s.hasBuilder])).toEqual([
      ["greenhollow", "api", true],
      ["test-cottage", "api", false],
      ["elmsgate", "bundled", true],
      ["villa-carpathia", "bundled", true],
    ]);
  });

  it("falls back to the bundled three when the API does not answer, or answers 500", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Promise.reject(new TypeError("Failed to fetch"))),
    );
    await refreshScenes();
    expect(getState().apiState).toBe("down");
    expect(getState().scenes.map((s) => s.id)).toEqual(SCENES.map((s) => s.id));
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("proxy error", { status: 500 })),
    );
    await refreshScenes();
    expect(getState().apiState).toBe("down");
  });

  it("marks every bundled scene as having a builder", async () => {
    vi.stubGlobal("__API_BASE__", "");
    await refreshScenes();
    expect(getState().apiState).toBe("none");
    expect(getState().scenes.every((s) => s.hasBuilder && s.source === "bundled")).toBe(true);
  });

  it("opens a scene from the API, through the schema, and keeps its version", async () => {
    const api = fakeApi({
      greenhollow: { json: sceneById("greenhollow")!.json, mtime: 42, hasBuilder: true },
    });
    await refreshScenes();
    expect(await openScene("greenhollow")).toBe(true);
    expect(getState().document?.id).toBe("greenhollow");
    expect(getState().sceneMtime).toBe(42);
    expect(api.calls.at(-1)).toMatchObject({ method: "GET", url: "/api/scenes/greenhollow" });
  });

  it("refuses an API scene that does not parse", async () => {
    fakeApi({ broken: { json: { id: "broken" }, mtime: 1, hasBuilder: false } });
    await refreshScenes();
    expect(await openScene("broken")).toBe(false);
    expect(getState().loadError).toMatch(/broken.scene.json failed to parse/);
  });
});

describe("saving", () => {
  async function openFromApi() {
    const api = fakeApi({
      greenhollow: { json: sceneById("greenhollow")!.json, mtime: 42, hasBuilder: true },
    });
    await refreshScenes();
    await openScene("greenhollow");
    return api;
  }

  it("sends the version it opened, and the new one on the next save", async () => {
    const api = await openFromApi();
    await saveOpenScene();
    expect(api.calls.at(-1)).toMatchObject({ method: "PUT", mtime: "42" });
    expect(getState().status).toMatch(/^Saved/);
    await saveOpenScene();
    expect(api.calls.at(-1)).toMatchObject({ method: "PUT", mtime: "43" });
    expect(getState().status).toMatch(/^Saved/);
  });

  it("says the file changed on disk, offers to reload it, and overwrites nothing", async () => {
    const api = await openFromApi();
    api.files.greenhollow!.json = { ...(sceneById("greenhollow")!.json as object), title: "By hand" };
    api.files.greenhollow!.mtime = 99;
    await saveOpenScene();
    expect(getState().dialog).toEqual({ kind: "stale" });
    expect(getState().alert).toMatch(/changed on disk since it was opened/);
    expect((api.files.greenhollow!.json as { title: string }).title).toBe("By hand");

    render(<SceneDialogs />);
    await userEvent.click(screen.getByRole("button", { name: "Reload from disk" }));
    await vi.waitFor(() => expect(getState().document?.title).toBe("By hand"));
    expect(getState().sceneMtime).toBe(99);
  });

  it("downloads the file and marks it saved in a build with no API", async () => {
    await openFromApi();
    vi.stubGlobal("__API_BASE__", "");
    const downloads = watchDownloads();
    retitle("Edited");
    expect(await saveOpenScene()).toBe(true);
    expect(downloads).toEqual(["greenhollow.scene.json"]);
    expect(getState().status).toBe("No API in this build. Downloaded instead");
    expect(isUnsaved(getState())).toBe(false);
  });
});

describe("a stopped API behind a proxy", () => {
  const openEdited = async () => {
    const api = fakeApi({ greenhollow: { json: sceneById("greenhollow")!.json, mtime: 42, hasBuilder: true } });
    await refreshScenes();
    await openScene("greenhollow");
    retitle("Edited");
    return api;
  };

  it.each([502, 503, 504])(
    "downloads the file when Save is answered %i, and keeps the edits unsaved",
    async (status) => {
      const api = await openEdited();
      const downloads = watchDownloads();
      api.answers.PUT = status;
      expect(await saveOpenScene()).toBe(false);
      expect(downloads).toEqual(["greenhollow.scene.json"]);
      expect(getState().status).toBe("The API is not answering. Downloaded instead");
      expect(isUnsaved(getState())).toBe(true);
    },
  );

  it.each([502, 503, 504])("says that New house created nothing when it is answered %i", async (status) => {
    const api = await openEdited();
    api.answers.POST = status;
    expect(await createHouse("Test Cottage", { copy: false })).toBe("The API is not answering, so nothing was created");
    expect(getState().document?.title).toBe("Edited");
  });

  it("takes a 500 as the API's own refusal, and downloads nothing", async () => {
    const api = await openEdited();
    const downloads = watchDownloads();
    api.answers.PUT = 500;
    api.answers.POST = 500;
    expect(await saveOpenScene()).toBe(false);
    expect(getState().status).toBe("The API refused the save (500)");
    expect(downloads).toEqual([]);
    expect(await createHouse("Test Cottage", { copy: false })).toBe("The API refused it (500)");
  });

  it("downloads once for two presses", async () => {
    const api = await openEdited();
    const downloads = watchDownloads();
    api.answers.PUT = 502;
    expect(await Promise.all([saveOpenScene(), saveOpenScene()])).toEqual([false, false]);
    expect(downloads).toEqual(["greenhollow.scene.json"]);
  });
});

describe("a Save pressed while another is on its way", () => {
  const openEdited = async () => {
    const api = fakeApi({
      greenhollow: { json: sceneById("greenhollow")!.json, mtime: 42, hasBuilder: true },
      "test-cottage": { json: { ...bundled("greenhollow"), id: "test-cottage" }, mtime: 7, hasBuilder: false },
    });
    await refreshScenes();
    await openScene("greenhollow");
    retitle("Edited");
    return api;
  };

  it("sends nothing more when the document has not changed", async () => {
    const api = await openEdited();
    const answer = api.holdPut();
    const presses = [saveOpenScene(), saveOpenScene()];
    answer();
    expect(await Promise.all(presses)).toEqual([true, true]);
    expect(api.puts().map((c) => c.mtime)).toEqual(["42"]);
    expect(getState().dialog).toBeNull();
    expect(getState().status).toMatch(/^Saved/);
    expect(isUnsaved(getState())).toBe(false);
  });

  it("waits, then writes the later edit with the version the first one brought back", async () => {
    const api = await openEdited();
    const answer = api.holdPut();
    const first = saveOpenScene();
    retitle("Edited again");
    const second = saveOpenScene();
    expect(api.puts()).toHaveLength(1);
    answer();
    expect(await Promise.all([first, second])).toEqual([true, true]);
    expect(api.puts().map((c) => c.mtime)).toEqual(["42", "43"]);
    expect(titleOf(api.files.greenhollow)).toBe("Edited again");
    expect(getState().dialog).toBeNull();
    expect(getState().sceneMtime).toBe(44);
    expect(isUnsaved(getState())).toBe(false);
  });

  it("still writes the scene it was pressed for when another one was opened meanwhile", async () => {
    const api = await openEdited();
    const answer = api.holdPut();
    const first = saveOpenScene();
    retitle("Edited again");
    const second = saveOpenScene();
    await openScene("test-cottage");
    answer();
    expect(await Promise.all([first, second])).toEqual([true, true]);
    expect(api.puts().map((c) => [c.url, c.mtime])).toEqual([
      ["/api/scenes/greenhollow", "42"],
      ["/api/scenes/greenhollow", "43"],
    ]);
    expect(titleOf(api.files.greenhollow)).toBe("Edited again");
    expect(getState().sceneId).toBe("test-cottage");
    expect(getState().sceneMtime).toBe(7);
  });

  it("saves another scene with that scene's own version", async () => {
    const api = await openEdited();
    const answer = api.holdPut();
    const first = saveOpenScene();
    await openScene("test-cottage");
    retitle("Cottage");
    const second = saveOpenScene();
    answer();
    expect(await Promise.all([first, second])).toEqual([true, true]);
    expect(api.puts().map((c) => [c.url, c.mtime])).toEqual([
      ["/api/scenes/greenhollow", "42"],
      ["/api/scenes/test-cottage", "7"],
    ]);
    expect(getState().sceneMtime).toBe(8);
    expect(isUnsaved(getState())).toBe(false);
  });
});

describe("saving a scene whose file was never read", () => {
  /** The page loads while the API is stopped, so the bundled copy opens. Then the API starts. */
  const openBundled = async (file: Partial<FakeFile> = {}) => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("", { status: 502 })),
    );
    await refreshScenes();
    await openScene("greenhollow");
    retitle("Edited");
    expect(getState().sceneMtime).toBeNull();
    return fakeApi({
      greenhollow: { json: sceneById("greenhollow")!.json, mtime: 42, hasBuilder: true, ...file },
    });
  };

  it("reads the file first, and writes with its version when it holds the same scene", async () => {
    const sameInAnotherOrder = Object.fromEntries(Object.entries(bundled("greenhollow")).reverse());
    const api = await openBundled({ json: sameInAnotherOrder });
    expect(await saveOpenScene()).toBe(true);
    expect(api.calls).toEqual([
      { method: "GET", url: "/api/scenes", mtime: null },
      { method: "GET", url: "/api/scenes/greenhollow", mtime: null },
      { method: "PUT", url: "/api/scenes/greenhollow", mtime: "42" },
    ]);
    expect(titleOf(api.files.greenhollow)).toBe("Edited");
    expect(getState().sceneMtime).toBe(43);
    expect(isUnsaved(getState())).toBe(false);
    expect(getState().apiState).toBe("up");
  });

  it("writes nothing over another scene, and Reload from disk shows that file", async () => {
    const api = await openBundled({ json: { ...bundled("greenhollow"), title: "By hand" } });
    expect(await saveOpenScene()).toBe(false);
    expect(api.puts()).toEqual([]);
    expect(titleOf(api.files.greenhollow)).toBe("By hand");
    expect(getState().dialog).toEqual({ kind: "stale" });
    expect(isUnsaved(getState())).toBe(true);

    render(<SceneDialogs />);
    await userEvent.click(screen.getByRole("button", { name: "Reload from disk" }));
    await vi.waitFor(() => expect(getState().document?.title).toBe("By hand"));
    expect(getState().sceneMtime).toBe(42);
  });

  it.each<[string, Partial<FakeFile>]>([
    ["is not JSON", { unreadable: { status: 400, error: "invalid_json" } }],
    ["the API refuses as a scene", { unreadable: { status: 422, error: "invalid_document" } }],
    ["this page cannot parse", { json: { id: "greenhollow" } }],
  ])("writes nothing over a file that %s", async (_what, file) => {
    const api = await openBundled(file);
    expect(await saveOpenScene()).toBe(false);
    expect(api.puts()).toEqual([]);
    expect(getState().dialog).toEqual({ kind: "stale" });
    expect(isUnsaved(getState())).toBe(true);
  });

  it("passes on the API's answer when there is no such file", async () => {
    const api = await openBundled();
    delete api.files.greenhollow;
    expect(await saveOpenScene()).toBe(false);
    expect(api.puts()).toEqual([]);
    expect(getState().status).toBe("The API refused the save (404): not_found");
    expect(getState().dialog).toBeNull();
  });

  it("downloads the file while the API is still stopped", async () => {
    await openBundled();
    const stopped = vi.fn(async (_url: string, _init?: RequestInit) => new Response("", { status: 502 }));
    vi.stubGlobal("fetch", stopped);
    const downloads = watchDownloads();
    expect(await saveOpenScene()).toBe(false);
    expect(stopped.mock.calls.map(([url]) => url)).toEqual(["/api/scenes"]);
    expect(downloads).toEqual(["greenhollow.scene.json"]);
    expect(getState().status).toBe("The API is not answering. Downloaded instead");
    expect(isUnsaved(getState())).toBe(true);
  });
});

describe("a bundled scene and its file", () => {
  const NOT_RETURNED = "The API did not return greenhollow.scene.json. Opened the bundled copy";
  const file = (more: Partial<FakeFile> = {}): Record<string, FakeFile> => ({
    greenhollow: { json: { ...bundled("greenhollow"), title: "In the file" }, mtime: 42, hasBuilder: true, ...more },
  });
  const isRed = (): boolean => document.querySelector("footer > [role=alert]") !== null;
  const modelsArrive = async (): Promise<void> => {
    await act(async () => assets.arrive());
  };

  it.each([
    [400, "invalid_json"],
    [422, "invalid_document"],
    [500, "internal"],
    [502, ""],
  ])("says so when the API answers %i for the file, also once the models are there", async (status, error) => {
    fakeApi(file({ unreadable: { status, error } }));
    await startEditor();
    expect(getState().document?.title).toBe("Greenhollow");
    expect(getState().sceneMtime).toBeNull();
    await vi.waitFor(() => expect(footer()).toBe(NOT_RETURNED));
    expect(isRed()).toBe(true);
    await modelsArrive();
    expect(footer()).toBe(NOT_RETURNED);
  });

  it("opens the copy without a word when there is no file", async () => {
    fakeApi({});
    await startEditor();
    await vi.waitFor(() => expect(footer()).toBe("Greenhollow loaded"));
    expect(isRed()).toBe(false);
    await modelsArrive();
    expect(footer()).toBe("1 asset loaded");
  });

  it("opens a file that was mended after the API made its list", async () => {
    fakeApi(file({ unlisted: true }));
    await startEditor();
    await vi.waitFor(() => expect(footer()).toBe("In the file loaded"));
    expect(isRed()).toBe(false);
    expect(getState().sceneMtime).toBe(42);
  });

  it("says it again after Reload from disk, and never writes the file", async () => {
    const api = fakeApi(file({ unreadable: { status: 400, error: "invalid_json" } }));
    await startEditor();
    retitle("Edited");
    await act(async () => void (await saveOpenScene()));
    await userEvent.click(screen.getByRole("button", { name: "Reload from disk" }));
    await vi.waitFor(() => expect(getState().document?.title).toBe("Greenhollow"));
    await vi.waitFor(() => expect(footer()).toBe(NOT_RETURNED));
    expect(api.puts()).toEqual([]);
  });

  it("never shows a plain loaded in red", async () => {
    vi.stubGlobal("__API_BASE__", "");
    await startEditor();
    act(() => setAlert("W-01 cannot be moved by dragging"));
    expect(isRed()).toBe(true);
    await act(async () => void (await openScene("elmsgate")));
    expect(footer()).toMatch(/ loaded$/);
    expect(isRed()).toBe(false);
  });
});

describe("a drawn house whose file cannot be read", () => {
  const lakeHouse = (more: Record<string, FakeFile> = {}): Record<string, FakeFile> => ({
    ...twoScenes(),
    "lake-house": { json: null, mtime: 9, hasBuilder: false, unreadable: { status: 400, error: "invalid_json" } },
    ...more,
  });
  const ROW = "lake-house.scene.json · cannot be read";
  const TODAY = [
    "greenhollow.scene.json",
    "test-cottage.scene.json · drawn",
    "elmsgate.scene.json",
    "villa-carpathia.scene.json",
  ];
  const picker = (): HTMLElement => screen.getByRole("combobox", { name: "Scene" });
  const rows = async (): Promise<string[]> =>
    (await screen.findAllByRole("option")).map((option) => (option.textContent ?? "").replace("✓", ""));
  const readsOfIt = (api: ReturnType<typeof fakeApi>): unknown[] =>
    api.calls.filter((call) => call.url.endsWith("/lake-house"));
  const stillGreenhollow = (loadId: number): void => {
    expect(picker().textContent).toContain("greenhollow.scene.json");
    expect(getState().document?.id).toBe("greenhollow");
    expect(getState().loadId).toBe(loadId);
    expect(getState().loadError).toBeNull();
  };

  it("keeps its row in the picker, last, dimmed and named", async () => {
    fakeApi(lakeHouse());
    await startEditor();
    await userEvent.click(picker());
    expect(await rows()).toEqual([...TODAY, ROW]);
    const dimmed = screen.getAllByRole("option").filter((option) => option.getAttribute("aria-disabled") === "true");
    expect(dimmed.map((option) => option.textContent)).toEqual([ROW]);
  });

  it("is not opened by a click, and the open scene stays open", async () => {
    const api = fakeApi(lakeHouse());
    await startEditor();
    const { loadId } = getState();
    await userEvent.click(picker());
    await userEvent.click(await screen.findByRole("option", { name: ROW }), { pointerEventsCheck: 0 });
    stillGreenhollow(loadId);
    expect(readsOfIt(api)).toEqual([]);
  });

  it.each([
    ["Enter on the last row of the open list", "{Enter}{End}{Enter}"],
    ["Space on the last row of the open list", "{Enter}{End} "],
    ["its first letter in the open list", "{Enter}l{Enter}"],
    ["its first letter on the closed picker", "l"],
  ])("is not opened by %s", async (_, keys) => {
    const api = fakeApi(lakeHouse());
    await startEditor();
    const { loadId } = getState();
    act(() => picker().focus());
    await userEvent.keyboard(keys);
    stillGreenhollow(loadId);
    expect(readsOfIt(api)).toEqual([]);
  });

  it("is missing, as before, when the API's answer does not name it", async () => {
    fakeApi(lakeHouse()).listScenesOnly();
    await startEditor();
    await userEvent.click(picker());
    expect(await rows()).toEqual(TODAY);
  });

  it("is not a second row for a bundled scene, which opens its copy and says so", async () => {
    const faulty = { json: null, mtime: 9, hasBuilder: true, unreadable: { status: 422, error: "invalid_document" } };
    fakeApi(lakeHouse({ elmsgate: faulty }));
    await startEditor();
    await userEvent.click(picker());
    expect(await rows()).toEqual([...TODAY, ROW]);
    await userEvent.click(screen.getByRole("option", { name: "elmsgate.scene.json" }));
    await vi.waitFor(() =>
      expect(footer()).toBe("The API did not return elmsgate.scene.json. Opened the bundled copy"),
    );
    expect(getState().document?.id).toBe("elmsgate");
  });
});

describe("a Save of a document with errors, pressed while another Save is on its way", () => {
  const REFUSED = "Not saved. The document has errors";
  const breakDocument = (): void =>
    act(() => {
      editDocument((draft) => {
        draft.subject.levels[0]!.walls[0]!.material = "no-such-material";
      });
    });
  const twoPresses = async () => {
    const api = fakeApi(twoScenes());
    await openEditor(42);
    const answer = api.holdPut();
    const first = saveOpenScene();
    breakDocument();
    let second = first;
    act(() => {
      second = saveOpenScene();
    });
    return { api, answer, ended: async () => Promise.all([first, second]) };
  };
  const onlyTheFirstWasSent = (api: ReturnType<typeof fakeApi>): void => {
    expect(api.puts().map((c) => c.url)).toEqual(["/api/scenes/greenhollow"]);
    expect(titleOf(api.files.greenhollow)).toBe("Edited");
    expect((api.files.greenhollow!.json as SceneDocument).subject.levels[0]!.walls[0]!.material).not.toBe(
      "no-such-material",
    );
  };

  it("says so at the press, and again once the first has ended", async () => {
    const { api, answer, ended } = await twoPresses();
    expect(footer()).toBe(REFUSED);
    await act(async () => {
      answer();
      expect(await ended()).toEqual([true, false]);
    });
    expect(footer()).toBe(REFUSED);
    expect(isUnsaved(getState())).toBe(true);
    onlyTheFirstWasSent(api);
  });

  it("says nothing about it over another scene", async () => {
    const { api, answer, ended } = await twoPresses();
    await act(async () => {
      await openScene("test-cottage");
      answer();
      expect(await ended()).toEqual([true, false]);
    });
    expect(getState().sceneId).toBe("test-cottage");
    expect(footer()).toMatch(/^Saved/);
    onlyTheFirstWasSent(api);
  });

  it("gives the unsaved-changes dialog its reason", async () => {
    const api = fakeApi(twoScenes());
    await openEditor(42);
    const answer = api.holdPut();
    const first = saveOpenScene();
    breakDocument();
    act(() => setDialog({ kind: "unsaved", next: { kind: "open", id: "test-cottage" } }));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Save" }));
    await act(async () => {
      answer();
      await first;
    });
    expect((await within(screen.getByRole("dialog")).findByRole("alert")).textContent).toBe(REFUSED);
    expect(getState().sceneId).toBe("greenhollow");
    onlyTheFirstWasSent(api);
  });
});

describe("a Save after one whose answer was lost", () => {
  const openEdited = async () => {
    const api = fakeApi(twoScenes());
    const downloads = watchDownloads();
    await openEditor(42);
    return { api, downloads };
  };
  /** The page loads while the API is stopped, so the bundled copy opens. Then the API starts. */
  const openBundledEdited = async () => {
    const stopped = vi.fn(async () => new Response("", { status: 502 }));
    vi.stubGlobal("fetch", stopped);
    const downloads = watchDownloads();
    await openEditor(null);
    return { api: fakeApi(twoScenes()), downloads };
  };
  const save = async (): Promise<boolean> => {
    let saved = false;
    await act(async () => {
      saved = await saveOpenScene();
    });
    return saved;
  };
  const byHand = (api: ReturnType<typeof fakeApi>, change: Partial<SceneDocument>): void => {
    const file = api.files.greenhollow!;
    file.json = { ...(file.json as object), ...change };
    file.mtime = 99;
  };
  const refusedAsChanged = (): void => {
    expect(footer()).toBe("Not saved. greenhollow.scene.json changed on disk since it was opened");
    expect(screen.getByRole("dialog").textContent).toContain("Reload from disk");
    expect(isUnsaved(getState())).toBe(true);
  };

  describe.each<Lost>(["failed request", "502"])("by a %s", (how) => {
    it("writes over what the page itself wrote, and opens no dialog", async () => {
      const { api, downloads } = await openEdited();
      api.losePut(how);
      expect(await save()).toBe(false);
      expect(footer()).toBe("The API is not answering. Downloaded instead");
      expect(downloads).toEqual(["greenhollow.scene.json"]);
      expect(titleOf(api.files.greenhollow)).toBe("Edited");

      expect(await save()).toBe(true);
      expect(footer()).toMatch(/^Saved · \d+ bytes$/);
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(api.puts().map((c) => c.mtime)).toEqual(["42", "42", "43"]);
      expect(getState().sceneMtime).toBe(44);
      expect(isUnsaved(getState())).toBe(false);
      expect(downloads).toHaveLength(1);
    });

    it("writes the edit made since", async () => {
      const { api } = await openEdited();
      api.losePut(how);
      await save();
      retitle("Edited again");
      expect(await save()).toBe(true);
      expect(titleOf(api.files.greenhollow)).toBe("Edited again");
      expect(footer()).toMatch(/^Saved/);
      expect(screen.queryByRole("dialog")).toBeNull();
    });

    it("goes on for a scene opened from the bundled copy", async () => {
      const { api } = await openBundledEdited();
      api.losePut(how);
      expect(await save()).toBe(false);
      expect(titleOf(api.files.greenhollow)).toBe("Edited");
      retitle("Edited again");
      expect(await save()).toBe(true);
      expect(titleOf(api.files.greenhollow)).toBe("Edited again");
      expect(api.puts().map((c) => c.mtime)).toEqual(["42", "43"]);
      expect(footer()).toMatch(/^Saved/);
      expect(screen.queryByRole("dialog")).toBeNull();
    });
  });

  it("goes on after two lost answers, when both were written", async () => {
    const { api } = await openEdited();
    api.losePut("failed request");
    await save();
    retitle("Second");
    // Its first PUT is refused as stale, so the answer that is lost is that of its second.
    api.beforePut(() => api.beforePut(() => api.losePut("502")));
    expect(await save()).toBe(false);
    expect(titleOf(api.files.greenhollow)).toBe("Second");
    retitle("Third");
    expect(await save()).toBe(true);
    expect(titleOf(api.files.greenhollow)).toBe("Third");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("goes on after two lost answers, when only the first was written", async () => {
    const { api } = await openEdited();
    api.losePut("failed request");
    await save();
    retitle("Second");
    api.answers.PUT = 502;
    expect(await save()).toBe(false);
    delete api.answers.PUT;
    expect(titleOf(api.files.greenhollow)).toBe("Edited");
    retitle("Third");
    expect(await save()).toBe(true);
    expect(titleOf(api.files.greenhollow)).toBe("Third");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("goes on for the scene it was pressed for, when another one is open by then", async () => {
    const { api } = await openEdited();
    api.losePut("failed request");
    const answer = api.holdPut();
    const first = saveOpenScene();
    retitle("Edited again");
    const second = saveOpenScene();
    await act(async () => {
      await openScene("test-cottage");
      answer();
      expect(await Promise.all([first, second])).toEqual([false, true]);
    });
    expect(titleOf(api.files.greenhollow)).toBe("Edited again");
    expect(getState().sceneId).toBe("test-cottage");
    expect(getState().sceneMtime).toBe(7);
    expect(api.files["test-cottage"]!.mtime).toBe(7);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("asks for nothing more once a Save was answered", async () => {
    const { api } = await openEdited();
    const before = api.calls.length;
    await save();
    retitle("Edited again");
    await save();
    expect(api.calls.slice(before).map((c) => [c.method, c.mtime])).toEqual([
      ["PUT", "42"],
      ["PUT", "43"],
    ]);
  });

  it.each<[string, Partial<SceneDocument>]>([
    ["what the page wrote, changed by hand", { title: "By hand" }],
    ["the scene as it was opened, put back by hand", { title: bundled("greenhollow").title }],
  ])("leaves %s alone, however often Save is pressed", async (_what, change) => {
    const { api } = await openEdited();
    api.losePut("failed request");
    await save();
    byHand(api, change);
    retitle("Edited again");
    expect(await save()).toBe(false);
    refusedAsChanged();
    expect(await save()).toBe(false);
    refusedAsChanged();
    expect(titleOf(api.files.greenhollow)).toBe(change.title);
    expect(api.files.greenhollow!.mtime).toBe(99);
  });

  it("leaves a change by hand alone in a scene opened from the bundled copy", async () => {
    const { api } = await openBundledEdited();
    api.losePut("failed request");
    await save();
    byHand(api, { title: "By hand" });
    expect(await save()).toBe(false);
    refusedAsChanged();
    expect(titleOf(api.files.greenhollow)).toBe("By hand");
    expect(api.puts()).toHaveLength(1);
  });

  it("leaves a file alone that no longer holds a scene", async () => {
    const { api } = await openEdited();
    api.losePut("failed request");
    await save();
    byHand(api, {});
    api.files.greenhollow!.unreadable = { status: 400, error: "invalid_json" };
    expect(await save()).toBe(false);
    refusedAsChanged();
    expect(api.files.greenhollow!.mtime).toBe(99);
  });

  it("leaves a change by hand alone that comes between the read and the write", async () => {
    const { api } = await openEdited();
    api.losePut("failed request");
    await save();
    api.beforePut(() => api.beforePut(() => byHand(api, { title: "By hand" })));
    expect(await save()).toBe(false);
    refusedAsChanged();
    expect(titleOf(api.files.greenhollow)).toBe("By hand");
    expect(api.puts().map((c) => c.mtime)).toEqual(["42", "42", "43"]);
  });

  it("is refused by its own write landing late, and goes on the time after", async () => {
    const { api } = await openBundledEdited();
    const land = api.delayPut();
    expect(await save()).toBe(false);
    retitle("Edited again");
    api.beforePut(land);
    expect(await save()).toBe(false);
    refusedAsChanged();
    expect(titleOf(api.files.greenhollow)).toBe("Edited");
    expect(await save()).toBe(true);
    expect(titleOf(api.files.greenhollow)).toBe("Edited again");
    expect(footer()).toMatch(/^Saved/);
  });

  it("no longer knows the lost document once a Save was answered", async () => {
    const { api } = await openEdited();
    api.losePut("failed request");
    await save();
    retitle("Edited again");
    expect(await save()).toBe(true);
    byHand(api, { title: "Edited" });
    retitle("Third");
    expect(await save()).toBe(false);
    refusedAsChanged();
    expect(titleOf(api.files.greenhollow)).toBe("Edited");
  });

  it("no longer knows the lost document once the scene was opened again", async () => {
    const { api } = await openEdited();
    api.losePut("failed request");
    await save();
    await act(async () => void (await openScene("greenhollow")));
    expect(getState().sceneMtime).toBe(43);
    byHand(api, {});
    retitle("Edited again");
    expect(await save()).toBe(false);
    refusedAsChanged();
    expect(titleOf(api.files.greenhollow)).toBe("Edited");
  });

  describe("by a 500 that came after the file was written", () => {
    it("writes over what the page itself wrote, and opens no dialog", async () => {
      const { api, downloads } = await openEdited();
      api.losePut("500");
      expect(await save()).toBe(false);
      expect(footer()).toBe("The API refused the save (500)");
      expect(titleOf(api.files.greenhollow)).toBe("Edited");

      retitle("Edited again");
      expect(await save()).toBe(true);
      expect(footer()).toMatch(/^Saved/);
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(titleOf(api.files.greenhollow)).toBe("Edited again");
      expect(getState().sceneMtime).toBe(44);
      expect(downloads).toEqual([]);
    });

    it("goes on for a scene opened from the bundled copy", async () => {
      const { api } = await openBundledEdited();
      api.losePut("500");
      expect(await save()).toBe(false);
      retitle("Edited again");
      expect(await save()).toBe(true);
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(titleOf(api.files.greenhollow)).toBe("Edited again");
    });

    it("leaves a change by hand alone", async () => {
      const { api } = await openEdited();
      api.losePut("500");
      await save();
      byHand(api, { title: "By hand" });
      expect(await save()).toBe(false);
      refusedAsChanged();
      expect(titleOf(api.files.greenhollow)).toBe("By hand");
      expect(api.files.greenhollow!.mtime).toBe(99);
    });
  });

  it("leaves a change by hand alone after a 500 that wrote nothing", async () => {
    const { api } = await openEdited();
    api.answers.PUT = 500;
    await save();
    delete api.answers.PUT;
    byHand(api, { title: "By hand" });
    expect(await save()).toBe(false);
    refusedAsChanged();
    expect(titleOf(api.files.greenhollow)).toBe("By hand");
  });

  it("does not take a document for its own that the API refused with a 422", async () => {
    const { api } = await openEdited();
    api.answers.PUT = 422;
    await save();
    delete api.answers.PUT;
    byHand(api, { title: "Edited" });
    retitle("Edited again");
    expect(await save()).toBe(false);
    refusedAsChanged();
    expect(titleOf(api.files.greenhollow)).toBe("Edited");
  });

  describe("that the browser sent twice", () => {
    it("is saved, with the size and the version of the file, and the next Save goes through", async () => {
      const { api, downloads } = await openEdited();
      retitle("Căsuța");
      const text = serializeScene(getState().document!);
      api.sendTwice("PUT");
      expect(await save()).toBe(true);
      expect(Buffer.byteLength(text)).toBeGreaterThan(text.length);
      expect(footer()).toBe(`Saved · ${Buffer.byteLength(text)} bytes`);
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(isUnsaved(getState())).toBe(false);
      expect(getState().sceneMtime).toBe(43);
      expect(titleOf(api.files.greenhollow)).toBe("Căsuța");
      expect(api.files.greenhollow!.mtime).toBe(43);

      retitle("Edited again");
      expect(await save()).toBe(true);
      expect(api.puts().map((c) => c.mtime)).toEqual(["42", "43"]);
      expect(titleOf(api.files.greenhollow)).toBe("Edited again");
      expect(downloads).toEqual([]);
    });

    it("is saved for a scene opened from the bundled copy", async () => {
      const { api } = await openBundledEdited();
      api.sendTwice("PUT");
      expect(await save()).toBe(true);
      expect(footer()).toMatch(/^Saved · \d+ bytes$/);
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(getState().sceneMtime).toBe(43);
      expect(api.files.greenhollow!.mtime).toBe(43);
    });

    /** A Save whose answer is lost, then one that finds the first one's text in the file and is sent twice. */
    const afterALostAnswer = async (api: ReturnType<typeof fakeApi>): Promise<void> => {
      api.losePut("failed request");
      await save();
      retitle("Edited again");
      api.beforePut(() => api.beforePut(() => api.sendTwice("PUT")));
      expect(await save()).toBe(true);
    };

    it("is saved after an earlier one whose answer was lost", async () => {
      const { api } = await openEdited();
      await afterALostAnswer(api);
      expect(footer()).toMatch(/^Saved · \d+ bytes$/);
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(titleOf(api.files.greenhollow)).toBe("Edited again");
      expect(getState().sceneMtime).toBe(44);
      expect(api.puts().map((c) => c.mtime)).toEqual(["42", "42", "43"]);
    });

    it("leaves no earlier document behind that counts as the page's own", async () => {
      const { api } = await openEdited();
      await afterALostAnswer(api);
      byHand(api, { title: "Edited" });
      retitle("Third");
      expect(await save()).toBe(false);
      refusedAsChanged();
      expect(titleOf(api.files.greenhollow)).toBe("Edited");
    });

    it("is saved when another scene is open by then, which keeps its own version", async () => {
      const { api } = await openEdited();
      api.sendTwice("PUT");
      const answer = api.holdPut();
      const saving = saveOpenScene();
      await act(async () => {
        await openScene("test-cottage");
        answer();
        expect(await saving).toBe(true);
      });
      expect(footer()).toMatch(/^Saved · \d+ bytes$/);
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(getState().sceneId).toBe("test-cottage");
      expect(getState().sceneMtime).toBe(7);
      expect(titleOf(api.files.greenhollow)).toBe("Edited");
    });

    it.each<[string, (api: ReturnType<typeof fakeApi>) => void]>([
      ["was changed by hand since", (api) => byHand(api, { title: "By hand" })],
      [
        "holds no scene by then",
        (api) => {
          api.files.greenhollow = { json: { id: "greenhollow" }, mtime: 99, hasBuilder: true };
        },
      ],
      [
        "can't be read by then",
        (api) => {
          api.files.greenhollow!.unreadable = { status: 502, error: "" };
        },
      ],
    ])("is refused when the file %s", async (_what, change) => {
      const { api } = await openEdited();
      api.sendTwice("PUT");
      const answer = api.holdPut();
      const saving = saveOpenScene();
      change(api);
      const file = structuredClone(api.files.greenhollow);
      await act(async () => {
        answer();
        expect(await saving).toBe(false);
      });
      refusedAsChanged();
      expect(api.files.greenhollow).toEqual(file);
    });
  });

  it("counts as saved when somebody else wrote the same text, and writes nothing", async () => {
    const { api } = await openEdited();
    byHand(api, { title: "Edited" });
    expect(await save()).toBe(true);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(getState().sceneMtime).toBe(99);
    expect(api.files.greenhollow!.mtime).toBe(99);
  });
});

describe("New house after one whose answer was lost", () => {
  const TAKEN = "There is already a scene called test-cottage. Choose another title.";
  const press = (title = "Test Cottage", copy = false) => createHouse(title, { copy });
  const openGreenhollow = async () => {
    const api = fakeApi({ greenhollow: { json: sceneById("greenhollow")!.json, mtime: 42, hasBuilder: true } });
    await refreshScenes();
    await openScene("greenhollow");
    return api;
  };
  const houseOf = (title: string): SceneDocument =>
    SceneDocument.parse(newHouseDocument("test-cottage", title, bundled("greenhollow")));
  const openFromPicker = async () => {
    await refreshScenes();
    await openScene("test-cottage");
  };
  /** The file is as it was, and the page is still in the scene the press came from. */
  const leftAlone = (api: ReturnType<typeof fakeApi>, file: FakeFile): void => {
    expect(api.files["test-cottage"]).toEqual(file);
    expect(getState().document?.id).toBe("greenhollow");
  };

  it.each<[Lost, string]>([
    ["failed request", "The API is not answering, so nothing was created"],
    ["502", "The API is not answering, so nothing was created"],
    ["500", "The API refused it (500)"],
  ])("opens the house it made, at the same press after a %s", async (how, said) => {
    const api = await openGreenhollow();
    api.losePost(how);
    expect(await press()).toBe(said);
    const made = structuredClone(api.files["test-cottage"]!);
    expect(titleOf(made)).toBe("Test Cottage");

    expect(await press()).toBeNull();
    expect(getState().document?.id).toBe("test-cottage");
    expect(getState().sceneMtime).toBe(1000);
    expect(getState().status).toBe("Test Cottage created as test-cottage.scene.json");
    expect(getState().showPlan).toBe(true);
    expect(getState().planTool).toBe("wall");
    expect(getState().scenes.find((s) => s.id === "test-cottage")?.hasBuilder).toBe(false);
    expect(api.files["test-cottage"]).toEqual(made);
  });

  it("opens the copy it made of the open scene, edits included", async () => {
    const api = await openGreenhollow();
    retitle("Edited");
    api.losePost("failed request");
    await press("Test Cottage", true);
    expect(await press("Test Cottage", true)).toBeNull();
    expect(getState().document?.id).toBe("test-cottage");
    expect(getState().document?.subject.levels[0]?.walls.length).toBeGreaterThan(5);
  });

  it("opens it after two lost answers in a row, whichever of them made it", async () => {
    const api = await openGreenhollow();
    api.answers.POST = 502;
    await press();
    delete api.answers.POST;
    expect(api.files["test-cottage"]).toBeUndefined();
    api.losePost("failed request");
    await press();
    expect(api.files["test-cottage"]).toBeDefined();
    api.losePost("failed request");
    expect(await press()).toBe("The API is not answering, so nothing was created");
    expect(await press()).toBeNull();
    expect(getState().document?.id).toBe("test-cottage");
  });

  it("still knows the house after another scene was opened", async () => {
    const api = await openGreenhollow();
    api.losePost("failed request");
    await press();
    await openScene("greenhollow");
    expect(await press()).toBeNull();
    expect(getState().document?.id).toBe("test-cottage");
  });

  it("tries again when the file could not be read", async () => {
    const api = await openGreenhollow();
    api.losePost("failed request");
    await press();
    api.files["test-cottage"]!.unreadable = { status: 502, error: "" };
    expect(await press()).toBe(TAKEN);
    delete api.files["test-cottage"]!.unreadable;
    expect(await press()).toBeNull();
  });

  it.each<[string, () => unknown]>([
    ["somebody else's house", () => ({ ...bundled("greenhollow"), id: "test-cottage", title: "Test Cottage" })],
    ["the same house with another title", () => houseOf("test cottage")],
    ["something that is no scene", () => ({})],
  ])("says the title is taken when the file holds %s", async (_what, json) => {
    const api = await openGreenhollow();
    api.answers.POST = 502;
    await press();
    delete api.answers.POST;
    const file = { json: json(), mtime: 5, hasBuilder: false };
    api.files["test-cottage"] = structuredClone(file);
    expect(await press()).toBe(TAKEN);
    leftAlone(api, file);
  });

  it("says the title is taken when only its capitals changed since", async () => {
    const api = await openGreenhollow();
    api.losePost("failed request");
    await press();
    const made = structuredClone(api.files["test-cottage"]!);
    expect(await press("Test COTTAGE")).toBe(TAKEN);
    leftAlone(api, made);
  });

  it.each<[string, () => Promise<unknown>]>([
    ["by the second press", () => press()],
    ["from the picker", () => openFromPicker()],
  ])("no longer knows the house once it was opened %s", async (_how, open) => {
    const api = await openGreenhollow();
    api.losePost("failed request");
    await press();
    await open();
    expect(getState().document?.id).toBe("test-cottage");
    await openScene("greenhollow");
    const before = api.calls.length;
    expect(await press()).toBe(TAKEN);
    expect(api.calls.slice(before).map((c) => c.method)).toEqual(["POST"]);
    expect(getState().document?.id).toBe("greenhollow");
  });

  it("does not know a house the API refused with a 422", async () => {
    const api = await openGreenhollow();
    // An earlier press may have left its id behind, and opening its house takes it out.
    api.files["test-cottage"] = { json: houseOf("Test Cottage"), mtime: 5, hasBuilder: false };
    await openFromPicker();
    await openScene("greenhollow");
    delete api.files["test-cottage"];
    api.answers.POST = 422;
    expect(await press()).toBe("The API refused it (422)");
    delete api.answers.POST;
    const file = { json: houseOf("Test Cottage"), mtime: 5, hasBuilder: false };
    api.files["test-cottage"] = structuredClone(file);
    expect(await press()).toBe(TAKEN);
    leftAlone(api, file);
  });

  describe("that the browser sent twice", () => {
    it("opens the house at the same press, and a second press says the title is taken", async () => {
      const api = await openGreenhollow();
      api.sendTwice("POST");
      expect(await press()).toBeNull();
      expect(getState().document?.id).toBe("test-cottage");
      expect(getState().sceneMtime).toBe(1000);
      expect(getState().status).toBe("Test Cottage created as test-cottage.scene.json");
      const made = structuredClone(api.files["test-cottage"]!);

      await openScene("greenhollow");
      expect(await press()).toBe(TAKEN);
      leftAlone(api, made);
    });

    it("says the title is taken when the API doesn't know the key", async () => {
      const api = await openGreenhollow();
      api.forgetKeys();
      api.sendTwice("POST");
      expect(await press()).toBe(TAKEN);
      expect(getState().document?.id).toBe("greenhollow");
    });

    it("has a key of its own for each press, also on a page without crypto.randomUUID", async () => {
      vi.stubGlobal("crypto", { getRandomValues: crypto.getRandomValues.bind(crypto) });
      const api = await openGreenhollow();
      await press();
      await press();
      await press("Lake House");
      expect(api.keys).toHaveLength(3);
      for (const key of api.keys) expect(key).toMatch(/^[0-9a-f]{32}$/);
      expect(new Set(api.keys).size).toBe(3);
    });
  });
});

describe("a refusal that comes after another scene was opened", () => {
  const refusedLate = async (refuse: (api: ReturnType<typeof fakeApi>) => void) => {
    const api = fakeApi({
      greenhollow: { json: sceneById("greenhollow")!.json, mtime: 42, hasBuilder: true },
      "test-cottage": { json: { ...bundled("greenhollow"), id: "test-cottage" }, mtime: 7, hasBuilder: false },
    });
    await refreshScenes();
    await openScene("greenhollow");
    retitle("Edited");
    refuse(api);
    const answer = api.holdPut();
    const saving = saveOpenScene();
    await openScene("test-cottage");
    setDialog({ kind: "keys" });
    answer();
    expect(await saving).toBe(false);
    expect(getState().sceneId).toBe("test-cottage");
    expect(getState().dialog).toEqual({ kind: "keys" });
  };

  it("names the scene that changed on disk, and opens no dialog", async () => {
    await refusedLate((api) => {
      api.files.greenhollow!.mtime = 99;
    });
    expect(getState().status).toBe("Not saved. greenhollow.scene.json changed on disk since it was opened");
  });

  it("names the scene the API refused", async () => {
    await refusedLate((api) => {
      api.answers.PUT = 500;
    });
    expect(getState().status).toBe("The API refused the save of greenhollow.scene.json (500)");
  });
});

describe("New house", () => {
  it("is off without an API, and says why", async () => {
    vi.stubGlobal("__API_BASE__", "");
    await refreshScenes();
    loadDocument(bundled("greenhollow"));
    render(<Toolbar onSave={vi.fn()} />);
    const button = screen.getByRole<HTMLButtonElement>("button", { name: "New house" });
    expect(button.disabled).toBe(true);
    expect(button.title).toMatch(/no API/);
  });

  it("is off when the API is down, and says how to start it", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("", { status: 500 })),
    );
    await refreshScenes();
    render(<Toolbar onSave={vi.fn()} />);
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "New house" }).title).toMatch(/npm run api/);
  });

  it("creates the house, opens it in the plan view with the Wall tool, and lists it as drawn", async () => {
    const api = fakeApi({
      greenhollow: { json: sceneById("greenhollow")!.json, mtime: 42, hasBuilder: true },
    });
    await refreshScenes();
    await openScene("greenhollow");
    expect(await createHouse("Test Cottage", { copy: false })).toBeNull();
    const posted = api.files["test-cottage"]!.json as { title: string; subject: { levels: unknown[] } };
    expect(posted.title).toBe("Test Cottage");
    expect(posted.subject.levels).toHaveLength(1);
    expect(getState().document?.id).toBe("test-cottage");
    expect(getState().document?.subject.levels[0]?.walls).toEqual([]);
    expect(getState().showPlan).toBe(true);
    expect(getState().planTool).toBe("wall");
    expect(getState().scenes.find((s) => s.id === "test-cottage")?.hasBuilder).toBe(false);
  });

  it("asks for another title when the id is taken", async () => {
    fakeApi({
      greenhollow: { json: sceneById("greenhollow")!.json, mtime: 42, hasBuilder: true },
      "test-cottage": { json: {}, mtime: 1, hasBuilder: false },
    });
    await refreshScenes();
    await openScene("greenhollow");
    expect(await createHouse("Test Cottage", { copy: false })).toMatch(/already a scene called test-cottage/);
    expect(getState().document?.id).toBe("greenhollow");
  });

  it("keeps the dialog open with the reason, through the UI", async () => {
    fakeApi({
      greenhollow: { json: sceneById("greenhollow")!.json, mtime: 42, hasBuilder: true },
      "test-cottage": { json: {}, mtime: 1, hasBuilder: false },
    });
    await refreshScenes();
    await openScene("greenhollow");
    render(
      <>
        <Toolbar onSave={vi.fn()} />
        <SceneDialogs />
      </>,
    );
    await userEvent.click(screen.getByRole("button", { name: "New house" }));
    await userEvent.type(screen.getByRole("textbox", { name: "Title" }), "Test Cottage");
    expect(screen.getByText("scenes/test-cottage.scene.json")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Create" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/Choose another title/);
  });
});

describe("the builder warning", () => {
  beforeEach(() => {
    setScenes(
      [
        { id: "greenhollow", title: "Greenhollow", hasBuilder: true, source: "api" },
        { id: "test-cottage", title: "Test Cottage", hasBuilder: false, source: "api" },
      ],
      "up",
    );
  });

  it("stops the first drawing tool in a scene with a builder, and says plainly why", async () => {
    loadDocument(bundled("greenhollow"));
    act(() => pickTool("wall"));
    expect(getState().planTool).toBe("select");
    render(<SceneDialogs />);
    expect(screen.getByRole("dialog").textContent).toContain(
      "Greenhollow is built from scenes/src/greenhollow.ts. Rebuilding the scenes erases what you draw here.",
    );
    await userEvent.click(screen.getByRole("button", { name: "Draw anyway" }));
    expect(getState().planTool).toBe("wall");
    act(() => setPlanTool("select"));
    act(() => pickTool("door"));
    expect(getState().dialog).toBeNull();
    expect(getState().planTool).toBe("door");
  });

  it("never warns for Select, or in a drawn scene", () => {
    loadDocument({ ...bundled("greenhollow"), id: "test-cottage" });
    pickTool("wall");
    expect(getState().dialog).toBeNull();
    expect(getState().planTool).toBe("wall");
    pickTool("select");
    expect(getState().dialog).toBeNull();
  });

  it("saves a copy as a new house with no builder, and draws in that without a warning", async () => {
    const api = fakeApi({
      greenhollow: { json: sceneById("greenhollow")!.json, mtime: 42, hasBuilder: true },
    });
    await refreshScenes();
    api.files["elm-copy-source"] = {
      json: { ...(sceneById("elmsgate")!.json as object), id: "elm-copy-source" },
      mtime: 3,
      hasBuilder: true,
    };
    await refreshScenes();
    await openScene("elm-copy-source");
    render(<SceneDialogs />);
    act(() => pickTool("wall"));
    await userEvent.click(screen.getByRole("button", { name: "Save as a new house" }));
    const title = screen.getByRole("textbox", { name: "Title" });
    await userEvent.clear(title);
    await userEvent.type(title, "Elm Copy");
    await userEvent.click(screen.getByRole("button", { name: "Create" }));
    await vi.waitFor(() => expect(getState().document?.id).toBe("elm-copy"));
    const copy = api.files["elm-copy"]!.json as SceneDocument;
    expect(copy.subject.levels.length).toBe(bundled("elmsgate").subject.levels.length);
    expect(serializeScene(SceneDocument.parse(copy))).toContain('"title": "Elm Copy"');
    expect(getState().scenes.find((s) => s.id === "elm-copy")?.hasBuilder).toBe(false);
    expect(getState().planTool).toBe("wall");
    expect(getState().dialog).toBeNull();
  });
});

describe("leaving a scene with unsaved edits", () => {
  const files = () => ({
    greenhollow: { json: sceneById("greenhollow")!.json, mtime: 5, hasBuilder: true },
    "test-cottage": { json: { ...bundled("greenhollow"), id: "test-cottage" }, mtime: 7, hasBuilder: false },
  });
  const open = async (): Promise<ReturnType<typeof fakeApi>> => {
    const api = fakeApi(files());
    await refreshScenes();
    await openScene("greenhollow");
    render(
      <>
        <Toolbar onSave={vi.fn()} />
        <SceneDialogs />
      </>,
    );
    return api;
  };
  const edit = (): void => retitle("Edited");
  const pickOther = async (): Promise<void> => {
    await userEvent.click(screen.getByRole("combobox", { name: "Scene" }));
    await userEvent.click(await screen.findByRole("option", { name: /test-cottage/ }));
  };
  const press = (name: string): Promise<void> => userEvent.click(screen.getByRole("button", { name }));
  const reloadAsks = (): boolean => {
    const event = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(event);
    return event.defaultPrevented;
  };

  it("asks nothing on a clean document", async () => {
    await open();
    expect(reloadAsks()).toBe(false);
    await pickOther();
    await vi.waitFor(() => expect(getState().sceneId).toBe("test-cottage"));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("keeps the edit and its undo step on Cancel", async () => {
    await open();
    edit();
    const edited = getState().document;
    expect(reloadAsks()).toBe(true);
    await pickOther();
    await press("Cancel");
    expect(getState().sceneId).toBe("greenhollow");
    expect(getState().document).toBe(edited);
    expect(getState().undoStack.map((step) => step.label)).toEqual(["Retitle"]);
  });

  it("drops the edit on Discard and opens the other scene", async () => {
    const api = await open();
    edit();
    await pickOther();
    await press("Discard");
    await vi.waitFor(() => expect(getState().sceneId).toBe("test-cottage"));
    expect(api.calls.filter((c) => c.method === "PUT")).toEqual([]);
    expect(reloadAsks()).toBe(false);
  });

  it("writes the file on Save, then opens the other scene", async () => {
    const api = await open();
    edit();
    await pickOther();
    await press("Save");
    await vi.waitFor(() => expect(getState().sceneId).toBe("test-cottage"));
    expect((api.files.greenhollow!.json as { title: string }).title).toBe("Edited");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("stays, and says why, when the save fails", async () => {
    const api = await open();
    edit();
    delete (api.files as Record<string, unknown>).greenhollow;
    await pickOther();
    await press("Save");
    expect((await screen.findByRole("alert")).textContent).toMatch(/refused the save \(404\)/);
    expect(getState().sceneId).toBe("greenhollow");
    expect(isUnsaved(getState())).toBe(true);
  });

  it("offers no Save while the API is down", async () => {
    await open();
    edit();
    act(() => setScenes(getState().scenes, "down"));
    await pickOther();
    expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
    expect(screen.getByRole("button", { name: "Discard" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeTruthy();
  });

  it("asks before a new house too, and goes on to its form", async () => {
    await open();
    edit();
    await press("New house");
    expect(screen.queryByRole("textbox", { name: "Title" })).toBeNull();
    await press("Discard");
    expect(await screen.findByRole("textbox", { name: "Title" })).toBeTruthy();
  });

  it("stays unsaved when more was drawn while the save was on its way", async () => {
    await open();
    edit();
    const saving = saveOpenScene();
    editDocument((draft) => {
      draft.title = "Edited again";
    });
    expect(await saving).toBe(true);
    expect(isUnsaved(getState())).toBe(true);
  });

  it("is not marked by a save of the scene that was open before", async () => {
    await open();
    edit();
    const saving = saveOpenScene();
    loadDocument(bundled("greenhollow"), "greenhollow");
    await saving;
    expect(isUnsaved(getState())).toBe(false);
  });
});
