import { serializerCompiler, validatorCompiler } from "@fastify/type-provider-zod";
import Fastify, { type FastifyInstance, type FastifyServerOptions } from "fastify";
import type { Config } from "./config.js";
import { healthRoutes } from "./features/health/index.js";
import { SceneIndex, sceneRoutes } from "./features/scenes/index.js";
import { corsPolicy } from "./plugins/cors.js";
import { errors } from "./plugins/errors.js";

export interface BuiltApp {
  app: FastifyInstance;
  index: SceneIndex;
}

export interface BuildAppOptions {
  server?: Pick<FastifyServerOptions, "logger">;
}

export async function buildApp(config: Config, options: BuildAppOptions = {}): Promise<BuiltApp> {
  const index = new SceneIndex(config.databasePath);
  await index.reindex(config.scenesDir);

  const app = Fastify(options.server);
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  await app.register(corsPolicy, { allowedOrigins: config.allowedOrigins });
  await app.register(errors);

  const context = { config, index };
  await app.register(healthRoutes, context);
  await app.register(sceneRoutes, context);

  app.addHook("onClose", async () => index.close());
  return { app, index };
}
