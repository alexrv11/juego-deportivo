import type { FastifyInstance } from "fastify";

export async function reserveRoute(app: FastifyInstance) {
  app.post("/reserve", async (request, reply) => {
    // TODO: implement reserve operation
    // 1. Idempotency check
    // 2. Validate request (Zod)
    // 3. BEGIN TRANSACTION → SELECT player FOR UPDATE
    // 4. Check balance >= stake
    // 5. Run risk engine
    // 6. Accept or reject
    // 7. COMMIT
    reply.status(501).send({ error: "Not implemented" });
  });
}
