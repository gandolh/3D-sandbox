import { mkdtemp, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { FastifyInstance } from "fastify";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildApp } from "../src/app.js";
import { loadConfig } from "../src/config.js";

type Files = typeof import("node:fs/promises");

/** The disk as the API writes on it: how many files it opened to write, and whether the next one fails. */
const disk = vi.hoisted(() => ({ writes: 0, failsNext: false }));

vi.mock("node:fs/promises", async (importOriginal) => {
  const real = await importOriginal<Files>();
  return {
    ...real,
    open: async (...args: Parameters<Files["open"]>) => {
      disk.writes += 1;
      if (disk.failsNext) {
        disk.failsNext = false;
        throw new Error("No space left on device");
      }
      return real.open(...args);
    },
  };
});

const REFERENCE = new URL("../../../scenes/villa-carpathia.scene.json", import.meta.url);

let dir: string;
let app: FastifyInstance;
let reference: Record<string, unknown>;

const pathOf = (id: string): string => join(dir, `${id}.scene.json`);
const create = (id: string, key?: string) =>
  app.inject({
    method: "POST",
    url: "/api/scenes",
    headers: key === undefined ? {} : { "idempotency-key": key },
    payload: { ...reference, id, title: id },
  });
type Answer = Awaited<ReturnType<typeof create>>;

const seen = (res: Answer) => [res.statusCode, res.body, res.headers["x-scene-mtime"]];
const onDisk = async (id: string) => [await readFile(pathOf(id), "utf8"), (await stat(pathOf(id))).mtimeMs];
const expectTaken = (res: Answer, id: string): void => {
  expect(res.statusCode).toBe(409);
  expect(res.json()).toEqual({ error: "exists", message: `Scene "${id}" already exists` });
};

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "solstice-repeated-"));
  reference = JSON.parse(await readFile(REFERENCE, "utf8")) as Record<string, unknown>;
  ({ app } = await buildApp(loadConfig({ scenesDir: dir, databasePath: ":memory:" }, {})));
});

afterEach(async () => {
  disk.writes = 0;
  disk.failsNext = false;
  await app.close();
  await rm(dir, { recursive: true, force: true });
});

describe("a new house that is sent a second time with the same key", () => {
  it("gets the first answer again, and the file isn't written", async () => {
    const first = await create("barn", "press-1");
    expect(first.statusCode).toBe(201);
    const file = await onDisk("barn");

    const second = await create("barn", "press-1");
    expect(seen(second)).toEqual(seen(first));
    expect(await onDisk("barn")).toEqual(file);
    expect(disk.writes).toBe(1);
  });

  it("waits for a first one that is still writing", async () => {
    const [first, second] = await Promise.all([create("barn", "press-1"), create("barn", "press-1")]);
    expect(first.statusCode).toBe(201);
    expect(seen(second)).toEqual(seen(first));
    expect(first.headers["x-scene-mtime"]).toBe(String((await stat(pathOf("barn"))).mtimeMs));
    expect(await readdir(dir)).toEqual(["barn.scene.json"]);
    expect(disk.writes).toBe(1);
  });

  it("is written by itself when the first one failed, before it or while it waited", async () => {
    disk.failsNext = true;
    expect((await create("barn", "press-1")).statusCode).toBe(500);
    expect((await create("barn", "press-1")).statusCode).toBe(201);

    disk.failsNext = true;
    const both = await Promise.all([create("mill", "press-2"), create("mill", "press-2")]);
    expect(both.map((res) => res.statusCode)).toEqual([500, 201]);
    expect((await readdir(dir)).sort()).toEqual(["barn.scene.json", "mill.scene.json"]);
  });

  it("is written once the file that was in its way is gone", async () => {
    await writeFile(pathOf("barn"), "{}", "utf8");
    expectTaken(await create("barn", "press-1"), "barn");
    await rm(pathOf("barn"));
    expect((await create("barn", "press-1")).statusCode).toBe(201);
  });

  it("is known for the last sixteen houses, and no longer", async () => {
    const ids = Array.from({ length: 17 }, (_, i) => `house-${i + 1}`);
    for (const id of ids) expect((await create(id, `press-${id}`)).statusCode).toBe(201);
    expectTaken(await create("house-1", "press-house-1"), "house-1");
    expect((await create("house-2", "press-house-2")).statusCode).toBe(201);
  });
});

describe("a new house whose id is taken", () => {
  it.each([
    ["another key", "press-2"],
    ["no key", undefined],
    ["an empty key", ""],
  ])("is refused with %s, and the file stays as it is", async (_what, key) => {
    await create("barn", "press-1");
    const file = await onDisk("barn");
    expectTaken(await create("barn", key), "barn");
    expect(await onDisk("barn")).toEqual(file);
  });

  it("is refused when both were sent without a key, or with an empty one", async () => {
    for (const [id, key] of [["barn", undefined] as const, ["mill", ""] as const]) {
      expect((await create(id, key)).statusCode).toBe(201);
      expectTaken(await create(id, key), id);
    }
  });
});

it("makes another house for the same key with another id", async () => {
  await create("barn", "press-1");
  const other = await create("mill", "press-1");
  expect(other.statusCode).toBe(201);
  expect(other.json()).toMatchObject({ id: "mill" });
  expect((await readdir(dir)).sort()).toEqual(["barn.scene.json", "mill.scene.json"]);
});
