import type { Pool } from "pg";
import { Money } from "../../domain/wallet/value-objects/money";
import { ReserveId } from "../../domain/betting/value-objects/reserve-id";
import type { WalletRepository } from "../../domain/wallet/repositories/wallet-repository";
import type { BetRepository } from "../../domain/betting/repositories/bet-repository";
import type { IdempotencyService } from "../services/idempotency.service";
import type { EventBus } from "../../infrastructure/messaging/event-bus";
import { ok, type Result } from "../../domain/shared/result";
import type { SettleRequest, SettleResponse } from "@gannar/types";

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

    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");

      const existing = await this.idempotency.check(idempotencyKey, client);
      if (existing) {
        await client.query("COMMIT");
        return ok(existing as SettleResponse);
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

      let balanceAfter: number | undefined;

      if (request.result === "won" && request.payout) {
        const wallet = await this.walletRepo.findByPlayerIdForUpdate(bet.playerId, client);
        if (!wallet) {
          await client.query("ROLLBACK");
          return ok({ reserveId: request.reserveId, status: "not_found" as const });
        }

        const payout = Money.create(parseFloat(request.payout), bet.stake.currency);
        wallet.settle(payout);
        bet.settleWin(payout);

        await this.walletRepo.save(wallet, client);
        balanceAfter = wallet.balance.amount;

        for (const event of wallet.clearEvents()) {
          this.eventBus.publish(event);
        }
      } else {
        bet.settleLoss();
      }

      await this.betRepo.update(bet, client);

      const response: SettleResponse = {
        reserveId: request.reserveId,
        status: "settled",
        balanceAfter,
      };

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
