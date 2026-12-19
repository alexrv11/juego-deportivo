import type { Pool } from "pg";
import { ReserveId } from "../../domain/betting/value-objects/reserve-id";
import type { WalletRepository } from "../../domain/wallet/repositories/wallet-repository";
import type { BetRepository } from "../../domain/betting/repositories/bet-repository";
import type { IdempotencyService } from "../services/idempotency.service";
import type { EventBus } from "../../infrastructure/messaging/event-bus";
import { ok, type Result } from "../../domain/shared/result";
import type { CancelRequest, CancelResponse } from "@gannar/types";

export class CancelBetCommand {
  constructor(
    private pool: Pool,
    private walletRepo: WalletRepository,
    private betRepo: BetRepository,
    private idempotency: IdempotencyService,
    private eventBus: EventBus
  ) {}

  async execute(request: CancelRequest): Promise<Result<CancelResponse, Error>> {
    const reserveId = ReserveId.create(request.reserveId);
    const idempotencyKey = reserveId.idempotencyKeyFor("cancel");

    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");

      const existing = await this.idempotency.check(idempotencyKey, client);
      if (existing) {
        await client.query("COMMIT");
        return ok(existing as CancelResponse);
      }

      const bet = await this.betRepo.findByReserveId(request.reserveId, client);
      if (!bet) {
        await client.query("ROLLBACK");
        return ok({ reserveId: request.reserveId, status: "not_found" as const });
      }

      if (bet.status.isTerminal) {
        await client.query("ROLLBACK");
        return ok({ reserveId: request.reserveId, status: "invalid_state" as const });
      }

      const wallet = await this.walletRepo.findByPlayerIdForUpdate(bet.playerId, client);
      if (!wallet) {
        await client.query("ROLLBACK");
        return ok({ reserveId: request.reserveId, status: "not_found" as const });
      }

      wallet.release(bet.stake);
      bet.cancel();

      await this.walletRepo.save(wallet, client);
      await this.betRepo.update(bet, client);

      const response: CancelResponse = { reserveId: request.reserveId, status: "cancelled" };
      await this.idempotency.record(idempotencyKey, response, client);
      await client.query("COMMIT");

      const allEvents = [...wallet.clearEvents(), ...bet.clearEvents()];
      for (const event of allEvents) {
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
