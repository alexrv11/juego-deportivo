import type { Pool } from "pg";
import type { BetRepository } from "../../domain/betting/repositories/bet-repository";
import type { IdempotencyService } from "../services/idempotency.service";
import type { EventBus } from "../../infrastructure/messaging/event-bus";
import { ReserveId } from "../../domain/betting/value-objects/reserve-id";
import { ok, fail, type Result } from "../../domain/shared/result";
import type { DebitRequest, DebitResponse } from "@cashbet/types";
import { fingerprint } from "../services/fingerprint";

export class ConfirmBetCommand {
  constructor(
    private pool: Pool,
    private betRepo: BetRepository,
    private idempotency: IdempotencyService,
    private eventBus: EventBus
  ) {}

  async execute(request: DebitRequest): Promise<Result<DebitResponse, Error>> {
    const reserveId = ReserveId.create(request.reserveId);
    const idempotencyKey = reserveId.idempotencyKeyFor("debit");
    const fp = fingerprint(request as unknown as Record<string, unknown>);

    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");

      const claim = await this.idempotency.claim(request.playerId, idempotencyKey, request.source, fp, client);

      if (claim.status === "completed") {
        await client.query("COMMIT");
        return ok(claim.response as DebitResponse);
      }

      if (claim.status === "in_progress") {
        await client.query("ROLLBACK");
        return fail(new Error("Request is already being processed. Retry later."));
      }

      if (claim.status === "fingerprint_mismatch") {
        await client.query("ROLLBACK");
        return fail(new Error("Idempotency key reused with different request parameters."));
      }

      const bet = await this.betRepo.findByReserveId(request.reserveId, client);
      if (!bet) {
        const response: DebitResponse = { reserveId: request.reserveId, status: "not_found" };
        await this.idempotency.complete(request.playerId, idempotencyKey, 200, response, client);
        await client.query("COMMIT");
        return ok(response);
      }

      if (!bet.status.canTransitionTo("debited")) {
        const response: DebitResponse = { reserveId: request.reserveId, status: "invalid_state" };
        await this.idempotency.complete(request.playerId, idempotencyKey, 200, response, client);
        await client.query("COMMIT");
        return ok(response);
      }

      bet.confirm();
      await this.betRepo.update(bet, client);

      const response: DebitResponse = { reserveId: request.reserveId, status: "confirmed" };
      await this.idempotency.complete(request.playerId, idempotencyKey, 200, response, client);
      await client.query("COMMIT");

      for (const event of bet.clearEvents()) {
        this.eventBus.publish(event);
      }

      return ok(response);
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }
}
