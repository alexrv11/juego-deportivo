import type { Pool } from "pg";
import { Money } from "../../domain/wallet/value-objects/money";
import { ReserveId } from "../../domain/betting/value-objects/reserve-id";
import type { WalletRepository } from "../../domain/wallet/repositories/wallet-repository";
import type { BetRepository } from "../../domain/betting/repositories/bet-repository";
import type { IdempotencyService } from "../services/idempotency.service";
import type { EventBus } from "../../infrastructure/messaging/event-bus";
import { ok, fail, type Result } from "../../domain/shared/result";
import type { SettleRequest, SettleResponse } from "@cashbet/types";
import { fingerprint } from "../services/fingerprint";

export class SettleBetCommand {
  constructor(
    private pool: Pool,
    private walletRepo: WalletRepository,
    private betRepo: BetRepository,
    private idempotency: IdempotencyService,
    private eventBus: EventBus
  ) {}

  async execute(request: SettleRequest): Promise<Result<SettleResponse, Error>> {
    const reserveId = ReserveId.create(request.reserveId);
    const idempotencyKey = reserveId.idempotencyKeyFor("settle");
    const fp = fingerprint(request as unknown as Record<string, unknown>);

    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");

      const claim = await this.idempotency.claim(request.playerId, idempotencyKey, request.source, fp, client);

      if (claim.status === "completed") {
        await client.query("COMMIT");
        return ok(claim.response as SettleResponse);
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
        const response: SettleResponse = { reserveId: request.reserveId, status: "not_found" };
        await this.idempotency.complete(request.playerId, idempotencyKey, 200, response, client);
        await client.query("COMMIT");
        return ok(response);
      }

      if (bet.status.isTerminal) {
        const response: SettleResponse = { reserveId: request.reserveId, status: "invalid_state" };
        await this.idempotency.complete(request.playerId, idempotencyKey, 200, response, client);
        await client.query("COMMIT");
        return ok(response);
      }

      let balanceAfter: number | undefined;

      if (request.result === "won" && request.payout) {
        const wallet = await this.walletRepo.findByPlayerIdForUpdate(bet.playerId, client);
        if (!wallet) {
          const response: SettleResponse = { reserveId: request.reserveId, status: "not_found" };
          await this.idempotency.complete(request.playerId, idempotencyKey, 200, response, client);
          await client.query("COMMIT");
          return ok(response);
        }

        const payout = Money.create(parseFloat(request.payout), bet.stake.currency);
        wallet.settle(payout);
        bet.settleWin(payout);

        await this.walletRepo.save(wallet, client);
        balanceAfter = wallet.balance.amount;

        // Append-only ledger: settle win
        await client.query(
          `INSERT INTO transactions (idempotency_key, player_id, bet_id, type, amount, balance_after)
           VALUES ($1, $2, $3, 'settle_win', $4, $5)`,
          [idempotencyKey, wallet.id, bet.id, payout.amount, wallet.balance.amount]
        );

        for (const event of wallet.clearEvents()) {
          this.eventBus.publish(event);
        }
      } else {
        bet.settleLoss();

        // Append-only ledger: settle loss (no balance change, but audit record)
        const walletForLedger = await this.walletRepo.findByPlayerIdForUpdate(bet.playerId, client);
        if (walletForLedger) {
          await client.query(
            `INSERT INTO transactions (idempotency_key, player_id, bet_id, type, amount, balance_after)
             VALUES ($1, $2, $3, 'settle_loss', 0, $4)`,
            [idempotencyKey, walletForLedger.id, bet.id, walletForLedger.balance.amount]
          );
        }
      }

      await this.betRepo.update(bet, client);

      const response: SettleResponse = {
        reserveId: request.reserveId,
        status: "settled",
        balanceAfter,
      };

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
