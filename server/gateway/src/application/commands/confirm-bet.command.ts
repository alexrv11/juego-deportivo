import type { Pool } from "pg";
import type { BetRepository } from "../../domain/betting/repositories/bet-repository";
import type { IdempotencyService } from "../services/idempotency.service";
import type { EventBus } from "../../infrastructure/messaging/event-bus";
import { ReserveId } from "../../domain/betting/value-objects/reserve-id";
import { BetNotFoundError, InvalidBetStateError } from "../../domain/betting/errors";
import { ok, fail, type Result } from "../../domain/shared/result";
import type { DebitRequest, DebitResponse } from "@gannar/types";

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

    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");

      const existing = await this.idempotency.check(idempotencyKey, client);
      if (existing) {
        await client.query("COMMIT");
        return ok(existing as DebitResponse);
      }

      const bet = await this.betRepo.findByReserveId(request.reserveId, client);
      if (!bet) {
        await client.query("ROLLBACK");
        return ok({ reserveId: request.reserveId, status: "not_found" as const });
      }

      if (!bet.status.canTransitionTo("debited")) {
        await client.query("ROLLBACK");
        return ok({ reserveId: request.reserveId, status: "invalid_state" as const });
      }

      bet.confirm();
      await this.betRepo.update(bet, client);

      const response: DebitResponse = { reserveId: request.reserveId, status: "confirmed" };
      await this.idempotency.record(idempotencyKey, response, client);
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
