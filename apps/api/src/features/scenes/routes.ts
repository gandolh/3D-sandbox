import type { FastifyPluginAsyncZod } from "@fastify/type-provider-zod";
import { SceneDocument } from "@solstice/schema";
import type { Config } from "../../config.js";
import { SceneNotFoundError, UnsafeIdError } from "./errors.js";
import { deleteSceneFile, hasBuilder, readSceneFile, sceneMtime, writeSceneFile } from "./files.js";
import { type SceneIndex, summarize } from "./index-db.js";
import {
  deletedSchema,
  errorReplySchema,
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
      const document = await readSceneFile(config.scenesDir, id);
      reply.header("x-scene-mtime", String(await sceneMtime(config.scenesDir, id)));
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

  app.post(
    "/api/scenes",
    { schema: { body: sceneBodySchema, response: { 201: SceneDocument, 409: errorReplySchema } } },
    async (request, reply) => {
      const body = request.body as { id?: unknown };
      const id = typeof body?.id === "string" ? body.id : "";
      if (await onDisk(id)) {
        return reply.code(409).send({ error: "exists", message: `Scene "${id}" already exists` });
      }
      const { document, bytes } = await writeSceneFile(config.scenesDir, id, request.body);
      index.upsert(await summarize(config.scenesDir, id, document, bytes));
      reply.header("x-scene-mtime", String(await sceneMtime(config.scenesDir, id)));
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

      const { document, bytes } = await writeSceneFile(config.scenesDir, id, request.body, expected);
      index.upsert(await summarize(config.scenesDir, id, document, bytes));
      reply.header("x-scene-mtime", String(await sceneMtime(config.scenesDir, id)));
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
