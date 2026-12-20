import type { FastifyInstance } from "fastify";
import { reserveSchema } from "../schemas/reserve.schema";
import type { ReserveBetCommand } from "../../../application/commands/reserve-bet.command";
import { mapIdempotencyError } from "../middleware/idempotency-errors";

export function reserveRoute(command: ReserveBetCommand) {
  return async function (app: FastifyInstance) {
    app.post("/reserve", async (request, reply) => {
      const body = reserveSchema.parse(request.body);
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
