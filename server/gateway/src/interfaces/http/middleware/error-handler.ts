import type { FastifyError, FastifyReply, FastifyRequest } from "fastify";
import { ZodError } from "zod";
import * as Sentry from "@sentry/node";

export function errorHandler(
  error: FastifyError,
  request: FastifyRequest,
  reply: FastifyReply
) {
  if (error instanceof ZodError) {
    return reply.status(400).send({
      error: "Validation error",
      details: error.errors,
    });
  }

  request.log.error(error);
  Sentry.captureException(error);

  return reply.status(500).send({
    error: "Internal server error",
  });
}
