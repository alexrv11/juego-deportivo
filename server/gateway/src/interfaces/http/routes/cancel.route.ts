import type { FastifyInstance } from "fastify";
import { cancelSchema } from "../schemas/reserve.schema";
import type { CancelBetCommand } from "../../../application/commands/cancel-bet.command";

export function cancelRoute(command: CancelBetCommand) {
  return async function (app: FastifyInstance) {
    app.post("/cancel", async (request, reply) => {
      const body = cancelSchema.parse(request.body);
      const result = await command.execute(body);

      if (!result.ok) {
        return reply.status(400).send({ error: result.error.message });
      }

      return reply.status(200).send(result.value);
    });
  };
}
