import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { serializeScene } from "@solstice/schema";
import type { FastifyInstance } from "fastify";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";
import { loadConfig } from "../src/config.js";
import type { SceneIndex } from "../src/features/scenes/index.js";

const REFERENCE = new URL("../../../scenes/villa-carpathia.scene.json", import.meta.url);

let dir: string;
let app: FastifyInstance;
let index: SceneIndex;
let reference: Record<string, unknown>;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "solstice-api-"));
  reference = JSON.parse(await readFile(REFERENCE, "utf8")) as Record<string, unknown>;
  await writeFile(join(dir, "villa-carpathia.scene.json"), serializeScene(reference as never), "utf8");
  ({ app, index } = await buildApp(loadConfig({ scenesDir: dir, databasePath: ":memory:" }, {})));
});

afterEach(async () => {
  await app.close();
  await rm(dir, { recursive: true, force: true });
});

const get = (url: string) => app.inject({ method: "GET", url });

describe("health and listing", () => {
  it("reports the scenes it indexed at boot", async () => {
    const res = await get("/api/health");
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ ok: true, scenes: 1 });
  });

  it("summarises each scene without re-reading the file", async () => {
    const { scenes } = (await get("/api/scenes")).json<{
      scenes: Array<Record<string, number | string>>;
    }>();
    expect(scenes).toHaveLength(1);
    expect(scenes[0]).toMatchObject({
      id: "villa-carpathia",
      title: "Villa Carpathia",
      walls: 4,
      openings: 5,
      shots: 2,
      warnings: 0,
    });
  });
});

describe("reading a scene", () => {
  it("returns the parsed document", async () => {
    const res = await get("/api/scenes/villa-carpathia");
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ id: "villa-carpathia", schemaVersion: 1 });
  });

  it("404s an unknown scene", async () => {
    expect((await get("/api/scenes/nope")).statusCode).toBe(404);
  });
});

describe("path traversal", () => {
  it.each(["..", "../secrets", "..%2Fsecrets", "a/b", "a.b", "-leading"])("rejects %s", async (id) => {
    const res = await get(`/api/scenes/${id}`);
    expect([400, 404]).toContain(res.statusCode);
    expect(res.statusCode).not.toBe(200);
  });

  it("rejects traversal on write too", async () => {
    const res = await app.inject({
      method: "PUT",
      url: "/api/scenes/..%2F..%2Fescape",
      payload: reference,
    });
    expect(res.statusCode).toBeGreaterThanOrEqual(400);
  });
});

describe("writing", () => {
  it("accepts a valid document and updates the index", async () => {
    const edited = structuredClone<Record<string, unknown>>(reference);
    edited.title = "Villa Carpathia II";

    const res = await app.inject({ method: "PUT", url: "/api/scenes/villa-carpathia", payload: edited });
    expect(res.statusCode).toBe(200);
    expect(index.get("villa-carpathia")?.title).toBe("Villa Carpathia II");

    const onDisk = JSON.parse(await readFile(join(dir, "villa-carpathia.scene.json"), "utf8")) as {
      title: string;
    };
    expect(onDisk.title).toBe("Villa Carpathia II");
  });

  it("refuses a document whose id disagrees with the route", async () => {
    const res = await app.inject({
      method: "PUT",
      url: "/api/scenes/villa-carpathia",
      payload: { ...reference, id: "something-else" },
    });
    expect(res.statusCode).toBe(422);
  });

  it("leaves the file byte-identical when the document has errors", async () => {
    const path = join(dir, "villa-carpathia.scene.json");
    const before = await readFile(path, "utf8");

    const broken = structuredClone(reference) as never as {
      subject: { levels: Array<{ walls: Array<{ material: string }> }> };
    };
    broken.subject.levels[0]!.walls[0]!.material = "no-such-material";

    const res = await app.inject({ method: "PUT", url: "/api/scenes/villa-carpathia", payload: broken });
    expect(res.statusCode).toBe(422);
    expect(res.json()).toMatchObject({ error: "invalid_document" });
    expect(res.json<{ findings: unknown[] }>().findings.length).toBeGreaterThan(0);

    expect(await readFile(path, "utf8")).toBe(before);
  });

  it("rejects a payload that is not a scene at all", async () => {
    const res = await app.inject({
      method: "PUT",
      url: "/api/scenes/villa-carpathia",
      payload: { hello: 1 },
    });
    expect(res.statusCode).toBe(422);
  });

  it("creates a new scene and refuses to create it twice", async () => {
    const fresh = { ...structuredClone(reference), id: "cabin", title: "Cabin" };
    expect((await app.inject({ method: "POST", url: "/api/scenes", payload: fresh })).statusCode).toBe(201);
    expect((await app.inject({ method: "POST", url: "/api/scenes", payload: fresh })).statusCode).toBe(409);
  });

  it("refuses to create over a hand-written file the index has not seen", async () => {
    const handmade = { ...structuredClone(reference), id: "handmade", title: "Precious Hand-Edited Scene" };
    const path = join(dir, "handmade.scene.json");
    await writeFile(path, serializeScene(handmade as never), "utf8");
    const before = await readFile(path, "utf8");
    expect(index.get("handmade")).toBeNull();

    const res = await app.inject({
      method: "POST",
      url: "/api/scenes",
      payload: { ...handmade, title: "Something else entirely" },
    });
    expect(res.statusCode).toBe(409);
    expect(res.json()).toMatchObject({ error: "exists" });
    expect(await readFile(path, "utf8")).toBe(before);
  });

  it("counts a file that does not load as present", async () => {
    const path = join(dir, "broken.scene.json");
    await writeFile(path, "{ not json", "utf8");
    const fresh = { ...structuredClone(reference), id: "broken", title: "Broken" };
    expect((await app.inject({ method: "POST", url: "/api/scenes", payload: fresh })).statusCode).toBe(409);
    expect(await readFile(path, "utf8")).toBe("{ not json");
  });
});

describe("deleting", () => {
  it("removes the file and the index row", async () => {
    expect((await app.inject({ method: "DELETE", url: "/api/scenes/villa-carpathia" })).statusCode).toBe(200);
    expect(index.get("villa-carpathia")).toBeNull();
    expect((await get("/api/scenes/villa-carpathia")).statusCode).toBe(404);
  });

  it("404s deleting something that is not there", async () => {
    expect((await app.inject({ method: "DELETE", url: "/api/scenes/ghost" })).statusCode).toBe(404);
  });
});

describe("the index is derived, not authoritative", () => {
  it("picks up a file written behind the API's back", async () => {
    const smuggled = { ...structuredClone(reference), id: "smuggled", title: "Smuggled In" };
    await writeFile(join(dir, "smuggled.scene.json"), serializeScene(smuggled as never), "utf8");

    expect(index.get("smuggled")).toBeNull();

    const res = await app.inject({ method: "POST", url: "/api/reindex" });
    expect(res.statusCode).toBe(200);
    expect(res.json<{ indexed: string[] }>().indexed).toContain("smuggled");
    expect(index.get("smuggled")?.title).toBe("Smuggled In");
  });

  it("notices a file edited behind the API's back", async () => {
    const edited = { ...structuredClone(reference), title: "Edited By Hand" };
    await writeFile(join(dir, "villa-carpathia.scene.json"), serializeScene(edited as never), "utf8");

    await app.inject({ method: "POST", url: "/api/reindex" });
    expect(index.get("villa-carpathia")?.title).toBe("Edited By Hand");
  });

  it("drops a broken file from the index instead of failing the whole rescan", async () => {
    await writeFile(join(dir, "broken.scene.json"), "{ not json", "utf8");
    const res = await app.inject({ method: "POST", url: "/api/reindex" });
    const body = res.json<{ indexed: string[]; failed: string[] }>();
    expect(body.failed).toContain("broken");
    expect(body.indexed).toContain("villa-carpathia");
  });

  it("can be rebuilt from nothing", async () => {
    const rebuilt = await index.reindex(dir);
    expect(rebuilt.indexed).toEqual(["villa-carpathia"]);
  });
});

describe("a scene file that cannot be read", () => {
  const NEWER = JSON.stringify({ schemaVersion: 99, id: "newer", title: "From a later Solstice" });
  const FAULTY = { broken: "{ not json", empty: "", newer: NEWER };
  const lists = async () => {
    const { scenes, unreadable } = (await get("/api/scenes")).json<{
      scenes: { id: string }[];
      unreadable: string[];
    }>();
    return { scenes: scenes.map((scene) => scene.id), unreadable };
  };
  const onDisk = async (): Promise<[string, string][]> =>
    Promise.all(
      (await readdir(dir))
        .sort()
        .map(async (file): Promise<[string, string]> => [file, await readFile(join(dir, file), "utf8")]),
    );
  const write = (id: string, contents: string): Promise<void> =>
    writeFile(join(dir, `${id}.scene.json`), contents, "utf8");
  const house = (id: string) => ({ ...structuredClone(reference), id, title: "A house" });

  beforeEach(async () => {
    for (const [id, contents] of Object.entries(FAULTY)) await write(id, contents);
    await app.inject({ method: "POST", url: "/api/reindex" });
  });

  it("is listed by its id, apart from the scenes", async () => {
    expect(await lists()).toEqual({ scenes: ["villa-carpathia"], unreadable: ["broken", "empty", "newer"] });
  });

  it("is listed from the start of the API", async () => {
    const second = await buildApp(loadConfig({ scenesDir: dir, databasePath: ":memory:" }, {}));
    const res = await second.app.inject({ method: "GET", url: "/api/scenes" });
    await second.app.close();
    expect(res.json<{ unreadable: string[] }>().unreadable).toEqual(["broken", "empty", "newer"]);
  });

  it("stays as it is on the disk through a scan, a list, a read and a refused write", async () => {
    const before = await onDisk();
    expect(before.map(([file]) => file)).toEqual([
      "broken.scene.json",
      "empty.scene.json",
      "newer.scene.json",
      "villa-carpathia.scene.json",
    ]);
    for (const id of Object.keys(FAULTY)) {
      const url = `/api/scenes/${id}`;
      const refused = id === "newer" ? 422 : 400;
      expect((await get(url)).statusCode).toBe(refused);
      expect((await app.inject({ method: "PUT", url, payload: house(id) })).statusCode).toBe(refused);
      expect((await app.inject({ method: "POST", url: "/api/scenes", payload: house(id) })).statusCode).toBe(409);
    }
    await app.inject({ method: "POST", url: "/api/reindex" });
    expect(await onDisk()).toEqual(before);
    expect((await lists()).unreadable).toEqual(["broken", "empty", "newer"]);
  });

  it("leaves the list when it is mended by hand and then saved, and is a scene again", async () => {
    await write("broken", serializeScene(house("broken") as never));
    const res = await app.inject({ method: "PUT", url: "/api/scenes/broken", payload: house("broken") });
    expect(res.statusCode).toBe(200);
    expect(await lists()).toEqual({ scenes: ["broken", "villa-carpathia"], unreadable: ["empty", "newer"] });
  });

  it("leaves the list when it is deleted through the API", async () => {
    expect((await app.inject({ method: "DELETE", url: "/api/scenes/empty" })).statusCode).toBe(200);
    expect(await lists()).toEqual({ scenes: ["villa-carpathia"], unreadable: ["broken", "newer"] });
  });

  it("changes places with the scenes at the next scan", async () => {
    await write("newer", serializeScene(house("newer") as never));
    await write("villa-carpathia", "{ not json");
    await rm(join(dir, "empty.scene.json"));
    await app.inject({ method: "POST", url: "/api/reindex" });
    expect(await lists()).toEqual({ scenes: ["newer"], unreadable: ["broken", "villa-carpathia"] });
  });
});

describe("the cross-origin boundary", () => {
  const preflight = (origin: string) =>
    app.inject({
      method: "OPTIONS",
      url: "/api/scenes",
      headers: { origin, "access-control-request-method": "DELETE" },
    });

  it("lets the dev client through", async () => {
    const res = await preflight("http://localhost:5173");
    expect(res.headers["access-control-allow-origin"]).toBe("http://localhost:5173");
  });

  it("does not reflect a foreign origin", async () => {
    const res = await preflight("https://evil.example");
    expect(res.headers["access-control-allow-origin"]).toBeUndefined();
  });

  it("keeps a 500's detail out of the response", async () => {
    await rm(dir, { recursive: true, force: true });
    const res = await app.inject({
      method: "PUT",
      url: "/api/scenes/villa-carpathia",
      payload: reference,
    });
    expect(res.statusCode).toBeGreaterThanOrEqual(400);
    expect(JSON.stringify(res.json())).not.toContain(dir);
  });

  it("does not publish the scenes directory on the health check", async () => {
    expect(JSON.stringify((await get("/api/health")).json())).not.toContain(dir);
  });
});

describe("writing a scene", () => {
  const read = () => app.inject({ method: "GET", url: "/api/scenes/villa-carpathia" });

  it("hands out the version the caller is holding", async () => {
    const res = await read();
    expect(Number(res.headers["x-scene-mtime"])).toBeGreaterThan(0);
  });

  it("refuses a write built on a stale read", async () => {
    const before = await read();
    const stale = Number(before.headers["x-scene-mtime"]);

    const meanwhile = { ...reference, title: "Changed by someone else" };
    await app.inject({ method: "PUT", url: "/api/scenes/villa-carpathia", payload: meanwhile });

    const res = await app.inject({
      method: "PUT",
      url: "/api/scenes/villa-carpathia",
      headers: { "x-scene-mtime": String(stale) },
      payload: { ...reference, title: "Would have clobbered it" },
    });
    expect(res.statusCode).toBe(409);

    const after = await read();
    expect(after.json<{ title: string }>().title).toBe("Changed by someone else");
  });

  it("accepts a write that carries the current version", async () => {
    const before = await read();
    const res = await app.inject({
      method: "PUT",
      url: "/api/scenes/villa-carpathia",
      headers: { "x-scene-mtime": String(before.headers["x-scene-mtime"]) },
      payload: { ...reference, title: "Edited" },
    });
    expect(res.statusCode).toBe(200);
    expect((await read()).json<{ title: string }>().title).toBe("Edited");
  });

  it("does not create a scene through PUT", async () => {
    const res = await app.inject({
      method: "PUT",
      url: "/api/scenes/villa-carpthia",
      payload: { ...reference, id: "villa-carpthia" },
    });
    expect(res.statusCode).toBe(404);
    expect(await readdir(dir)).not.toContain("villa-carpthia.scene.json");
  });

  it("leaves no temp files beside the scenes", async () => {
    await app.inject({ method: "PUT", url: "/api/scenes/villa-carpathia", payload: reference });
    expect((await readdir(dir)).filter((f) => f.endsWith(".tmp"))).toEqual([]);
  });
});

describe("which scenes have a builder", () => {
  it("says so per scene, from src/<id>.ts beside the scene files", async () => {
    await mkdir(join(dir, "src"));
    await writeFile(join(dir, "src", "villa-carpathia.ts"), "export default {};\n", "utf8");
    const drawn = { ...reference, id: "test-cottage", title: "Test Cottage" };
    expect((await app.inject({ method: "POST", url: "/api/scenes", payload: drawn })).statusCode).toBe(201);

    const { scenes } = (await get("/api/scenes")).json<{ scenes: { id: string; hasBuilder: boolean }[] }>();
    expect(scenes.map((s) => [s.id, s.hasBuilder])).toEqual([
      ["test-cottage", false],
      ["villa-carpathia", true],
    ]);
  });

  it("notices a builder added after boot, because it is never stored", async () => {
    const before = (await get("/api/scenes")).json<{ scenes: { hasBuilder: boolean }[] }>();
    expect(before.scenes[0]!.hasBuilder).toBe(false);
    await mkdir(join(dir, "src"));
    await writeFile(join(dir, "src", "villa-carpathia.ts"), "export default {};\n", "utf8");
    const after = (await get("/api/scenes")).json<{ scenes: { hasBuilder: boolean }[] }>();
    expect(after.scenes[0]!.hasBuilder).toBe(true);
    expect(Object.keys(index.list()[0]!)).not.toContain("hasBuilder");
  });

  it("does not count a directory named like a builder", async () => {
    await mkdir(join(dir, "src", "villa-carpathia.ts"), { recursive: true });
    const { scenes } = (await get("/api/scenes")).json<{ scenes: { hasBuilder: boolean }[] }>();
    expect(scenes[0]!.hasBuilder).toBe(false);
  });
});

describe("the version after a write", () => {
  it("hands back the new mtime, so a second conditional save goes through", async () => {
    const read = await get("/api/scenes/villa-carpathia");
    const first = await app.inject({
      method: "PUT",
      url: "/api/scenes/villa-carpathia",
      headers: { "x-scene-mtime": String(read.headers["x-scene-mtime"]) },
      payload: { ...reference, title: "First" },
    });
    expect(first.statusCode).toBe(200);
    const next = first.headers["x-scene-mtime"];
    expect(Number(next)).toBeGreaterThan(0);
    const second = await app.inject({
      method: "PUT",
      url: "/api/scenes/villa-carpathia",
      headers: { "x-scene-mtime": String(next) },
      payload: { ...reference, title: "Second" },
    });
    expect(second.statusCode).toBe(200);
  });

  it("hands a creator the version it now holds", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/scenes",
      payload: { ...reference, id: "test-cottage", title: "Test Cottage" },
    });
    expect(res.statusCode).toBe(201);
    const fresh = await get("/api/scenes/test-cottage");
    expect(res.headers["x-scene-mtime"]).toBe(fresh.headers["x-scene-mtime"]);
  });
});
