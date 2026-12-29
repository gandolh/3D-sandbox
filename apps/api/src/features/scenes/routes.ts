import type { FastifyPluginAsyncZod } from "@fastify/type-provider-zod";
import { SceneDocument } from "@solstice/schema";
import type { Config } from "../../config.js";
import { ApiError } from "../../lib/api-error.js";
import { SceneNotFoundError, UnsafeIdError } from "./errors.js";
import { deleteSceneFile, hasBuilder, readSceneFile, readSceneVersion, writeSceneFile } from "./files.js";
import { type SceneIndex, summarize } from "./index-db.js";
import { rememberRepeats } from "./repeats.js";
import {
  deletedSchema,
  errorReplySchema,
  newHouseHeadersSchema,
  preconditionHeadersSchema,
  reindexedSchema,
  savedSchema,
  sceneBodySchema,
  sceneListSchema,
  sceneParamsSchema,
} from "./schemas.js";

export interface ScenesOptions {
  config: Pick<Config, "scenesDir">;
  index: SceneIndex;
}

export const sceneRoutes: FastifyPluginAsyncZod<ScenesOptions> = async (app, { config, index }) => {
  app.get("/api/scenes", { schema: { response: { 200: sceneListSchema } } }, async () => ({
    scenes: await Promise.all(
      index.list().map(async (scene) => ({ ...scene, hasBuilder: await hasBuilder(config.scenesDir, scene.id) })),
    ),
    unreadable: index.unreadable(),
  }));

  app.get(
    "/api/scenes/:id",
    { schema: { params: sceneParamsSchema, response: { 200: SceneDocument } } },
    async (request, reply) => {
      const { id } = request.params;
      const { document, mtime } = await readSceneVersion(config.scenesDir, id);
      reply.header("x-scene-mtime", String(mtime));
      return document;
    },
  );

  const onDisk = async (id: string): Promise<boolean> => {
    try {
      await readSceneFile(config.scenesDir, id);
      return true;
    } catch (error) {
      if (error instanceof SceneNotFoundError) return false;
      if (error instanceof UnsafeIdError) throw error;
      return true;
    }
  };

  const newHouse = async (id: string, input: unknown): Promise<{ document: SceneDocument; mtime: number }> => {
    if (await onDisk(id)) throw new ApiError("exists", `Scene "${id}" already exists`);
    const { document, bytes, mtime } = await writeSceneFile(config.scenesDir, id, input);
    index.upsert(await summarize(config.scenesDir, id, document, bytes));
    return { document, mtime };
  };
  const repeats = rememberRepeats<Awaited<ReturnType<typeof newHouse>>>();

  app.post(
    "/api/scenes",
    { schema: { headers: newHouseHeadersSchema, body: sceneBodySchema, response: { 201: SceneDocument } } },
    async (request, reply) => {
      const body = request.body as { id?: unknown };
      const id = typeof body?.id === "string" ? body.id : "";
      const key = request.headers["idempotency-key"] ?? "";
      const make = () => newHouse(id, request.body);
      const { document, mtime } = await (key === "" ? make() : repeats.answer(key, id, make));
      reply.header("x-scene-mtime", String(mtime));
      return reply.code(201).send(document);
    },
  );

  app.put(
    "/api/scenes/:id",
    {
      schema: {
        params: sceneParamsSchema,
        headers: preconditionHeadersSchema,
        body: sceneBodySchema,
        response: { 200: savedSchema, 400: errorReplySchema },
      },
    },
    async (request, reply) => {
      const { id } = request.params;
      const header = request.headers["x-scene-mtime"];
      const expected = typeof header === "string" && header !== "" ? Number(header) : undefined;
      if (expected !== undefined && !Number.isFinite(expected)) {
        return reply.code(400).send({ error: "invalid_precondition", message: "x-scene-mtime must be a number" });
      }

      await readSceneFile(config.scenesDir, id);

      const { document, bytes, mtime } = await writeSceneFile(config.scenesDir, id, request.body, expected);
      index.upsert(await summarize(config.scenesDir, id, document, bytes));
      reply.header("x-scene-mtime", String(mtime));
      return { ok: true as const, id, bytes, warnings: index.get(id)?.warnings ?? 0 };
    },
  );

  app.delete(
    "/api/scenes/:id",
    { schema: { params: sceneParamsSchema, response: { 200: deletedSchema } } },
    async (request) => {
      const { id } = request.params;
      await deleteSceneFile(config.scenesDir, id);
      index.remove(id);
      return { ok: true as const, id };
    },
  );

  app.post("/api/reindex", { schema: { response: { 200: reindexedSchema } } }, async () => {
    const result = await index.reindex(config.scenesDir);
    return { ok: true as const, ...result };
  });
};
