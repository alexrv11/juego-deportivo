import type { FastifyInstance } from "fastify";
import { cashOutSchema } from "../schemas/reserve.schema";
import type { CashOutBetCommand } from "../../../application/commands/cashout-bet.command";
import { mapIdempotencyError } from "../middleware/idempotency-errors";

export function cashOutRoute(command: CashOutBetCommand) {
  return async function (app: FastifyInstance) {
    app.post("/cashout", async (request, reply) => {
      const body = cashOutSchema.parse(request.body);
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
