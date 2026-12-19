import type { FastifyInstance } from "fastify";
import { reserveSchema } from "../schemas/reserve.schema";
import type { ReserveBetCommand } from "../../../application/commands/reserve-bet.command";

export function reserveRoute(command: ReserveBetCommand) {
  return async function (app: FastifyInstance) {
    app.post("/reserve", async (request, reply) => {
      const body = reserveSchema.parse(request.body);
      const result = await command.execute(body);

      if (!result.ok) {
        return reply.status(400).send({ error: result.error.message });
      }

      const status = result.value.status === "accepted" ? 200 : 200;
      return reply.status(status).send(result.value);
    });
  };
}
