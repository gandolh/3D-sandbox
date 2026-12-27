import cors from "@fastify/cors";
import type { FastifyPluginAsync } from "fastify";
import fp from "fastify-plugin";

export interface CorsPolicyOptions {
  allowedOrigins: string[];
}

/** What the web app sends. The plugin leaves PUT out by default. */
const METHODS = ["GET", "HEAD", "POST", "PUT"];
/** The version of a scene file, which a page on another address can't read unless the API names it. */
const EXPOSED_HEADERS = ["x-scene-mtime"];

const corsOrigins: FastifyPluginAsync<CorsPolicyOptions> = async (app, { allowedOrigins }) => {
  await app.register(cors, { origin: allowedOrigins, methods: METHODS, exposedHeaders: EXPOSED_HEADERS });
};

export const corsPolicy = fp(corsOrigins, { name: "cors-policy" });
