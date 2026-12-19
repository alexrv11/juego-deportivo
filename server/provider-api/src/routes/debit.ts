import type { FastifyInstance } from "fastify";

export async function debitRoute(app: FastifyInstance) {
  app.post("/debit", async (request, reply) => {
    // TODO: implement debit operation
    // 1. Idempotency check
    // 2. Find bet by reserveId
    // 3. Verify status is RESERVED
    // 4. Update status → DEBITED
    // 5. Create transaction
    reply.status(501).send({ error: "Not implemented" });
  });
}
