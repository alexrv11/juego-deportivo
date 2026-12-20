import type { FastifyInstance } from "fastify";
import { settleSchema } from "../schemas/reserve.schema";
import type { SettleBetCommand } from "../../../application/commands/settle-bet.command";
import { mapIdempotencyError } from "../middleware/idempotency-errors";

export function settleRoute(command: SettleBetCommand) {
  return async function (app: FastifyInstance) {
    app.post("/settle", async (request, reply) => {
      const body = settleSchema.parse(request.body);
      const result = await command.execute(body);

      if (!result.ok) {
        const mapped = mapIdempotencyError(result.error);
        if (mapped) return reply.status(mapped.status).send({ error: mapped.message });
        return reply.status(400).send({ error: result.error.message });
      }

      return reply.status(200).send(result.value);
    });
  };
}
