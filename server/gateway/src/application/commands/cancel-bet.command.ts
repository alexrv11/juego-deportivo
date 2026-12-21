import type { Pool } from "pg";
import { ReserveId } from "../../domain/betting/value-objects/reserve-id";
import type { WalletRepository } from "../../domain/wallet/repositories/wallet-repository";
import type { BetRepository } from "../../domain/betting/repositories/bet-repository";
import type { IdempotencyService } from "../services/idempotency.service";
import type { EventBus } from "../../infrastructure/messaging/event-bus";
import { ok, fail, type Result } from "../../domain/shared/result";
import type { CancelRequest, CancelResponse } from "@cashbet/types";
import { fingerprint } from "../services/fingerprint";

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
    const fp = fingerprint(request as unknown as Record<string, unknown>);

    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");

      const claim = await this.idempotency.claim(request.playerId, idempotencyKey, request.source, fp, client);

      if (claim.status === "completed") {
        await client.query("COMMIT");
        return ok(claim.response as CancelResponse);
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
        const response: CancelResponse = { reserveId: request.reserveId, status: "not_found" };
        await this.idempotency.complete(request.playerId, idempotencyKey, 200, response, client);
        await client.query("COMMIT");
        return ok(response);
      }

      if (bet.status.isTerminal) {
        const response: CancelResponse = { reserveId: request.reserveId, status: "invalid_state" };
        await this.idempotency.complete(request.playerId, idempotencyKey, 200, response, client);
        await client.query("COMMIT");
        return ok(response);
      }

      const wallet = await this.walletRepo.findByPlayerIdForUpdate(bet.playerId, client);
      if (!wallet) {
        const response: CancelResponse = { reserveId: request.reserveId, status: "not_found" };
        await this.idempotency.complete(request.playerId, idempotencyKey, 200, response, client);
        await client.query("COMMIT");
        return ok(response);
      }

      wallet.release(bet.stake);
      bet.cancel();

      await this.walletRepo.save(wallet, client);
      await this.betRepo.update(bet, client);

      // Append-only ledger: cancel (refund)
      await client.query(
        `INSERT INTO transactions (idempotency_key, player_id, bet_id, type, amount, balance_after)
         VALUES ($1, $2, $3, 'cancel', $4, $5)`,
        [idempotencyKey, wallet.id, bet.id, bet.stake.amount, wallet.balance.amount]
      );

      const response: CancelResponse = { reserveId: request.reserveId, status: "cancelled" };
      await this.idempotency.complete(request.playerId, idempotencyKey, 200, response, client);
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
