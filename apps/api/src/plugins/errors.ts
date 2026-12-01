import { ResponseSerializationError } from "@fastify/type-provider-zod";
import { SceneValidationError } from "@solstice/schema";
import type { FastifyPluginAsync } from "fastify";
import fp from "fastify-plugin";
import { ApiError, ERROR_STATUS, type ErrorCode } from "../lib/api-error.js";

function clientErrorCode(status: number): ErrorCode {
  if (status === 404) return "not_found";
  if (status === 413) return "too_large";
  return "bad_request";
}

function statusOf(error: unknown): number | undefined {
  if (typeof error !== "object" || error === null || !("statusCode" in error)) return undefined;
  return typeof error.statusCode === "number" ? error.statusCode : undefined;
}

const errorHandling: FastifyPluginAsync = async (app) => {
  app.setErrorHandler((error: unknown, request, reply) => {
    if (error instanceof SceneValidationError) {
      return reply.code(ERROR_STATUS.invalid_document).send({ error: "invalid_document", findings: error.findings });
    }
    if (error instanceof ApiError) {
      return reply.code(ERROR_STATUS[error.code]).send({ error: error.code, message: error.message, ...error.details });
    }
    if (error instanceof SyntaxError) {
      return reply.code(ERROR_STATUS.invalid_json).send({ error: "invalid_json", message: error.message });
    }
    const status = statusOf(error);
    if (status !== undefined && status >= 400 && status < 500) {
      const message = error instanceof Error ? error.message : "The request is not valid.";
      return reply.code(status).send({ error: clientErrorCode(status), message });
    }
    if (error instanceof ResponseSerializationError) {
      request.log.error(
        { err: error, issues: error.cause.issues },
        `${error.method} ${error.url}: the reply doesn't match its schema`,
      );
    } else {
      request.log.error({ err: error }, "unhandled error");
    }
    return reply.code(ERROR_STATUS.internal).send({ error: "internal", message: "The API failed; its log says why." });
  });

  app.setNotFoundHandler((request, reply) =>
    reply.code(404).send({ error: "not_found", message: `There is no route ${request.method} ${request.url}.` }),
  );
};

export const errors = fp(errorHandling, { name: "errors" });
