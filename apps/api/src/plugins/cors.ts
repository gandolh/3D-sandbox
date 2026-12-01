import cors from "@fastify/cors";
import type { FastifyPluginAsync } from "fastify";
import fp from "fastify-plugin";

export interface CorsPolicyOptions {
  allowedOrigins: string[];
}

const corsOrigins: FastifyPluginAsync<CorsPolicyOptions> = async (app, { allowedOrigins }) => {
  await app.register(cors, { origin: allowedOrigins });
};

export const corsPolicy = fp(corsOrigins, { name: "cors-policy" });
