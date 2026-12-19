import type { FastifyInstance } from "fastify";
import { debitSchema } from "../schemas/reserve.schema";
import type { ConfirmBetCommand } from "../../../application/commands/confirm-bet.command";

export function debitRoute(command: ConfirmBetCommand) {
  return async function (app: FastifyInstance) {
    app.post("/debit", async (request, reply) => {
      const body = debitSchema.parse(request.body);
      const result = await command.execute(body);

      if (!result.ok) {
        return reply.status(400).send({ error: result.error.message });
      }

      return reply.status(200).send(result.value);
    });
  };
}
