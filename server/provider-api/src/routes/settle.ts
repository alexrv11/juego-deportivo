import type { FastifyInstance } from "fastify";

export async function settleRoute(app: FastifyInstance) {
  app.post("/settle", async (request, reply) => {
    // TODO: implement settle operation
    // 1. Idempotency check
    // 2. Find bet by reserveId
    // 3. Verify status ∈ {RESERVED, DEBITED}
    // 4. BEGIN TRANSACTION → lock player
    // 5. If win: balance += payout
    // 6. Update bet status
    // 7. Create transaction
    // 8. COMMIT
    reply.status(501).send({ error: "Not implemented" });
  });
}
