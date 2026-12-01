import type { FastifyPluginAsyncZod } from "@fastify/type-provider-zod";
import { z } from "zod";
import type { Config } from "../../config.js";

export interface HealthOptions {
  config: Pick<Config, "scenesDir">;
  index: { list(): readonly unknown[] };
}

const healthSchema = z.object({ ok: z.literal(true), scenesConfigured: z.boolean(), scenes: z.number().int() });

export const healthRoutes: FastifyPluginAsyncZod<HealthOptions> = async (app, { config, index }) => {
  app.get("/api/health", { schema: { response: { 200: healthSchema } } }, async () => ({
    ok: true as const,
    scenesConfigured: config.scenesDir.length > 0,
    scenes: index.list().length,
  }));
};
