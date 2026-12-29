import { z } from "zod";

const sceneListItemSchema = z.object({
  id: z.string(),
  title: z.string(),
  bytes: z.number().int(),
  mtime: z.number(),
  walls: z.number().int(),
  openings: z.number().int(),
  shots: z.number().int(),
  scatterInstances: z.number().int(),
  warnings: z.number().int(),
  hasBuilder: z.boolean(),
});

export const sceneListSchema = z.object({ scenes: z.array(sceneListItemSchema), unreadable: z.array(z.string()) });

export const sceneParamsSchema = z.object({ id: z.string() });

export const sceneBodySchema = z.unknown();

export const errorReplySchema = z.object({ error: z.string(), message: z.string() });

export const preconditionHeadersSchema = z.looseObject({ "x-scene-mtime": z.string().optional() });

export const newHouseHeadersSchema = z.looseObject({ "idempotency-key": z.string().optional() });

export const savedSchema = z.object({
  ok: z.literal(true),
  id: z.string(),
  bytes: z.number().int(),
  warnings: z.number().int(),
});

export const deletedSchema = z.object({ ok: z.literal(true), id: z.string() });

export const reindexedSchema = z.object({
  ok: z.literal(true),
  indexed: z.array(z.string()),
  failed: z.array(z.string()),
});
