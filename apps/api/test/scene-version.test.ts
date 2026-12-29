import { mkdtemp, readdir, readFile, rm, stat, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { serializeScene } from "@solstice/schema";
import type { FastifyInstance } from "fastify";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildApp } from "../src/app.js";
import { loadConfig } from "../src/config.js";

type Files = typeof import("node:fs/promises");

/**
 * What somebody does to a scene file in the moment after the API read its text, opened a temporary file for a new one, or
 * renamed that into place.
 */
const between = vi.hoisted(() => ({
  read: null as (() => Promise<void>) | null,
  open: null as (() => Promise<void>) | null,
  rename: null as (() => Promise<void>) | null,
}));

vi.mock("node:fs/promises", async (importOriginal) => {
  const real = await importOriginal<Files>();
  const once = async (moment: "read" | "open" | "rename"): Promise<void> => {
    const act = between[moment];
    between[moment] = null;
    await act?.();
  };
  return {
    ...real,
    readFile: async (...args: Parameters<Files["readFile"]>) => {
      const text = await real.readFile(...args);
      await once("read");
      return text;
    },
    rename: async (...args: Parameters<Files["rename"]>) => {
      await real.rename(...args);
      await once("rename");
    },
    // A new file starts in 1970, so a time that is taken before its last byte shows.
    open: async (...args: Parameters<Files["open"]>) => {
      const handle = await real.open(...args);
      await handle.utimes(1, 1);
      await once("open");
      return handle;
    },
  };
});

const REFERENCE = new URL("../../../scenes/villa-carpathia.scene.json", import.meta.url);
const IDS = ["barn", "cottage", "mill"];

let dir: string;
let app: FastifyInstance;
let reference: Record<string, unknown>;

const pathOf = (id: string): string => join(dir, `${id}.scene.json`);
const scene = (id: string, title: string): Record<string, unknown> => ({ ...reference, id, title });
const textOf = (id: string, title: string): string => serializeScene(scene(id, title) as never);

/** Another program writes the file, some seconds after the time it has. */
const editByHand = async (id: string): Promise<void> => {
  const { mtimeMs } = await stat(pathOf(id));
  await writeFile(pathOf(id), textOf(id, "Edited by hand"), "utf8");
  await utimes(pathOf(id), mtimeMs / 1000 + 5, mtimeMs / 1000 + 5);
};

const read = (id: string) => app.inject({ method: "GET", url: `/api/scenes/${id}` });
const create = (id: string) => app.inject({ method: "POST", url: "/api/scenes", payload: scene(id, "New") });
const save = (id: string, title: string, version: unknown) =>
  app.inject({
    method: "PUT",
    url: `/api/scenes/${id}`,
    headers: { "x-scene-mtime": String(version) },
    payload: scene(id, title),
  });

const expectTheEditToStay = async (id: string, version: unknown): Promise<void> => {
  const res = await save(id, "From the page", version);
  expect(res.statusCode).toBe(409);
  expect(res.json()).toMatchObject({ error: "stale" });
  expect(await readFile(pathOf(id), "utf8")).toBe(textOf(id, "Edited by hand"));
};

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "solstice-version-"));
  reference = JSON.parse(await readFile(REFERENCE, "utf8")) as Record<string, unknown>;
  for (const id of IDS) await writeFile(pathOf(id), textOf(id, id), "utf8");
  ({ app } = await buildApp(loadConfig({ scenesDir: dir, databasePath: ":memory:" }, {})));
});

afterEach(async () => {
  between.read = null;
  between.open = null;
  between.rename = null;
  await app.close();
  await rm(dir, { recursive: true, force: true });
});

describe("a scene file that is edited by hand in the moment the API handles it", () => {
  it("keeps the edit when it came right after a read", async () => {
    between.read = () => editByHand("barn");
    const opened = await read("barn");
    expect(between.read).toBeNull();
    expect(opened.json()).toMatchObject({ title: "barn" });
    await expectTheEditToStay("barn", opened.headers["x-scene-mtime"]);
  });

  it("keeps the edit when it came right after a save", async () => {
    const opened = await read("barn");
    between.rename = () => editByHand("barn");
    const saved = await save("barn", "First save", opened.headers["x-scene-mtime"]);
    expect(between.rename).toBeNull();
    expect(saved.statusCode).toBe(200);
    await expectTheEditToStay("barn", saved.headers["x-scene-mtime"]);
  });

  it("keeps the edit when it came right after a new house", async () => {
    between.rename = () => editByHand("chapel");
    const created = await create("chapel");
    expect(between.rename).toBeNull();
    expect(created.statusCode).toBe(201);
    await expectTheEditToStay("chapel", created.headers["x-scene-mtime"]);
  });
});

describe("a scene file that somebody changes while the API writes the new one", () => {
  const folder = async () =>
    Promise.all(
      (await readdir(dir))
        .sort()
        .map(async (name) => [name, await readFile(join(dir, name), "utf8"), (await stat(join(dir, name))).mtimeMs]),
    );
  /** Runs `act` in that moment. The returned function gives the scene files as they were right after it. */
  const whileWriting = (act: () => Promise<void>) => {
    let left: Awaited<ReturnType<typeof folder>> = [];
    between.open = async () => {
      await act();
      left = (await folder()).filter(([name]) => String(name).endsWith(".scene.json"));
    };
    return () => {
      expect(between.open).toBeNull();
      return left;
    };
  };

  it("keeps an edit by hand, and refuses the save as stale", async () => {
    const opened = await read("barn");
    const left = whileWriting(() => editByHand("barn"));
    const res = await save("barn", "From the page", opened.headers["x-scene-mtime"]);
    expect(res.statusCode).toBe(409);
    expect(res.json()).toMatchObject({ error: "stale" });
    expect(await readFile(pathOf("barn"), "utf8")).toBe(textOf("barn", "Edited by hand"));
    expect(await folder()).toEqual(left());
  });

  it("doesn't make a deleted file again, and answers 404", async () => {
    const opened = await read("barn");
    const left = whileWriting(() => rm(pathOf("barn")));
    const res = await save("barn", "From the page", opened.headers["x-scene-mtime"]);
    expect(res.statusCode).toBe(404);
    expect(res.json()).toEqual({ error: "not_found", message: 'No scene "barn"' });
    expect((await readdir(dir)).sort()).toEqual(["cottage.scene.json", "mill.scene.json"]);
    expect(await folder()).toEqual(left());
  });

  it("keeps a file that was put where a new house goes, and says that it exists", async () => {
    const left = whileWriting(() => writeFile(pathOf("chapel"), textOf("chapel", "Put there by hand"), "utf8"));
    const res = await create("chapel");
    expect(res.statusCode).toBe(409);
    expect(res.json()).toEqual({ error: "exists", message: 'Scene "chapel" already exists' });
    expect(await readFile(pathOf("chapel"), "utf8")).toBe(textOf("chapel", "Put there by hand"));
    expect(await folder()).toEqual(left());
  });

  it("is not even written beside the scene when the version is too old from the start", async () => {
    const opened = await read("barn");
    await editByHand("barn");
    whileWriting(async () => undefined);
    await expectTheEditToStay("barn", opened.headers["x-scene-mtime"]);
    expect(between.open).not.toBeNull();
  });

  it("is still written over by a save that carries no version", async () => {
    whileWriting(() => editByHand("barn"));
    const res = await app.inject({ method: "PUT", url: "/api/scenes/barn", payload: scene("barn", "From the page") });
    expect(res.statusCode).toBe(200);
    expect(await readFile(pathOf("barn"), "utf8")).toBe(textOf("barn", "From the page"));
  });
});

describe("the version the API hands out", () => {
  it("is the time of the file, for a read, a save and a new house", async () => {
    const answers = [await read("barn")];
    expect(answers[0]!.headers["x-scene-mtime"]).toBe(String((await stat(pathOf("barn"))).mtimeMs));
    const saved = await save("barn", "Saved", answers[0]!.headers["x-scene-mtime"]);
    expect(saved.headers["x-scene-mtime"]).toBe(String((await stat(pathOf("barn"))).mtimeMs));
    const created = await create("chapel");
    expect(created.headers["x-scene-mtime"]).toBe(String((await stat(pathOf("chapel"))).mtimeMs));
  });

  it("lets two saves in a row through, and nothing else in the folder is touched", async () => {
    const others = async () =>
      Promise.all(
        ["cottage", "mill"].map(async (id) => [await readFile(pathOf(id)), (await stat(pathOf(id))).mtimeMs]),
      );
    const before = await others();

    const opened = await read("barn");
    const first = await save("barn", "First save", opened.headers["x-scene-mtime"]);
    const second = await save("barn", "Second save", first.headers["x-scene-mtime"]);

    expect([opened.statusCode, first.statusCode, second.statusCode]).toEqual([200, 200, 200]);
    expect(await readFile(pathOf("barn"), "utf8")).toBe(textOf("barn", "Second save"));
    expect(await others()).toEqual(before);
    expect((await readdir(dir)).sort()).toEqual(IDS.map((id) => `${id}.scene.json`));
  });

  it("isn't asked for a scene that is not there, which stays a 404", async () => {
    const res = await read("nowhere");
    expect(res.statusCode).toBe(404);
    expect(res.json()).toEqual({ error: "not_found", message: 'No scene "nowhere"' });
  });
});
