import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { FastifyInstance } from "fastify";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";
import { loadConfig } from "../src/config.js";

const REFERENCE = new URL("../../../scenes/villa-carpathia.scene.json", import.meta.url);
const URL_OF_SCENE = "/api/scenes/villa-carpathia";
const PAGE = "https://editor.example";
const STRANGER = "https://stranger.example";

let dir: string;
let app: FastifyInstance;
let text: string;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "solstice-cors-"));
  text = await readFile(REFERENCE, "utf8");
  await writeFile(join(dir, "villa-carpathia.scene.json"), text, "utf8");
  ({ app } = await buildApp(loadConfig({ scenesDir: dir, databasePath: ":memory:", allowedOrigins: [PAGE] }, {})));
});

afterEach(async () => {
  await app.close();
  await rm(dir, { recursive: true, force: true });
});

/** What a browser asks before a Save that carries a version. */
const askForSave = (origin: string) =>
  app.inject({
    method: "OPTIONS",
    url: URL_OF_SCENE,
    headers: {
      origin,
      "access-control-request-method": "PUT",
      "access-control-request-headers": "content-type,x-scene-mtime",
    },
  });

const namesIn = (header: unknown): string[] =>
  String(header)
    .split(",")
    .map((name) => name.trim())
    .sort();

describe("a page on another address that the API knows", () => {
  it("may send what the web app sends, and no DELETE", async () => {
    const res = await askForSave(PAGE);
    expect(res.statusCode).toBe(204);
    expect(res.headers["access-control-allow-origin"]).toBe(PAGE);
    expect(namesIn(res.headers["access-control-allow-methods"])).toEqual(["GET", "HEAD", "POST", "PUT"]);
    expect(namesIn(res.headers["access-control-allow-headers"])).toEqual(["content-type", "x-scene-mtime"]);
  });

  it("may send a new house with its key", async () => {
    const res = await app.inject({
      method: "OPTIONS",
      url: "/api/scenes",
      headers: {
        origin: PAGE,
        "access-control-request-method": "POST",
        "access-control-request-headers": "content-type,idempotency-key",
      },
    });
    expect(res.statusCode).toBe(204);
    expect(namesIn(res.headers["access-control-allow-headers"])).toEqual(["content-type", "idempotency-key"]);
  });

  it("can read the version on an opened scene and on a saved one, and no other header", async () => {
    const read = await app.inject({ method: "GET", url: URL_OF_SCENE, headers: { origin: PAGE } });
    const saved = await app.inject({
      method: "PUT",
      url: URL_OF_SCENE,
      headers: { origin: PAGE, "content-type": "application/json" },
      payload: text,
    });
    for (const res of [read, saved]) {
      expect(res.statusCode).toBe(200);
      expect(Number(res.headers["x-scene-mtime"])).toBeGreaterThan(0);
      expect(res.headers["access-control-allow-origin"]).toBe(PAGE);
      expect(namesIn(res.headers["access-control-expose-headers"])).toEqual(["x-scene-mtime"]);
    }
  });
});

describe("a page the API doesn't know", () => {
  it("is not named in any answer, so its browser refuses the read and the save", async () => {
    const asked = await askForSave(STRANGER);
    const read = await app.inject({ method: "GET", url: URL_OF_SCENE, headers: { origin: STRANGER } });
    for (const res of [asked, read]) expect(res.headers["access-control-allow-origin"]).toBeUndefined();
  });
});
