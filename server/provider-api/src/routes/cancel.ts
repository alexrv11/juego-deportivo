import type { FastifyInstance } from "fastify";

export async function cancelRoute(app: FastifyInstance) {
  app.post("/cancel", async (request, reply) => {
    // TODO: implement cancel operation
    // 1. Idempotency check
    // 2. Find bet by reserveId
    // 3. Verify status ∈ {RESERVED, DEBITED}
    // 4. BEGIN TRANSACTION → lock player
    // 5. balance += stake
    // 6. Update bet status → CANCELLED
    // 7. Create transaction
    // 8. COMMIT
    reply.status(501).send({ error: "Not implemented" });
  });
}
