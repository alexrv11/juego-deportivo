import type { Pool } from "pg";
import { ReserveId } from "../../domain/betting/value-objects/reserve-id";
import { Money } from "../../domain/wallet/value-objects/money";
import type { WalletRepository } from "../../domain/wallet/repositories/wallet-repository";
import type { BetRepository } from "../../domain/betting/repositories/bet-repository";
import type { IdempotencyService } from "../services/idempotency.service";
import type { EventBus } from "../../infrastructure/messaging/event-bus";
import { ok, fail, type Result } from "../../domain/shared/result";
import type { CashOutRequest, CashOutResponse } from "@cashbet/types";
import { fingerprint } from "../services/fingerprint";

// Cash-out margin: the house keeps 5% of the potential payout
const CASHOUT_MARGIN = 0.05;

export function calculateCashOutAmount(stake: number, potentialPayout: number): number {
  // Cash-out value = potential payout minus the house margin
  // This gives the bettor less than the full potential payout (the house's advantage)
  // but more than zero (incentive to cash out)
  const fairValue = (stake + potentialPayout) / 2;
  const cashOutValue = fairValue * (1 - CASHOUT_MARGIN);
  return Math.round(cashOutValue * 100) / 100;
}

export class CashOutBetCommand {
  constructor(
    private pool: Pool,
    private walletRepo: WalletRepository,
    private betRepo: BetRepository,
    private idempotency: IdempotencyService,
    private eventBus: EventBus
  ) {}

  async execute(request: CashOutRequest): Promise<Result<CashOutResponse, Error>> {
    const reserveId = ReserveId.create(request.reserveId);
    const idempotencyKey = reserveId.idempotencyKeyFor("cashout");
    const fp = fingerprint(request as unknown as Record<string, unknown>);

    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");

      const claim = await this.idempotency.claim(request.playerId, idempotencyKey, request.source, fp, client);

      if (claim.status === "completed") {
        await client.query("COMMIT");
        return ok(claim.response as CashOutResponse);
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
        const response: CashOutResponse = { reserveId: request.reserveId, status: "not_found" };
        await this.idempotency.complete(request.playerId, idempotencyKey, 200, response, client);
        await client.query("COMMIT");
        return ok(response);
      }

      if (bet.status.isTerminal) {
        const response: CashOutResponse = { reserveId: request.reserveId, status: "invalid_state" };
        await this.idempotency.complete(request.playerId, idempotencyKey, 200, response, client);
        await client.query("COMMIT");
        return ok(response);
      }

      const wallet = await this.walletRepo.findByPlayerIdForUpdate(bet.playerId, client);
      if (!wallet) {
        const response: CashOutResponse = { reserveId: request.reserveId, status: "not_found" };
        await this.idempotency.complete(request.playerId, idempotencyKey, 200, response, client);
        await client.query("COMMIT");
        return ok(response);
      }

      const cashOutValue = calculateCashOutAmount(bet.stake.amount, bet.potentialPayout.amount);
      const cashOutMoney = Money.create(cashOutValue, bet.stake.currency);

      // Credit cash-out amount to player (net: they get cashOutValue, stake was already deducted)
      wallet.settle(cashOutMoney);
      bet.cashOut(cashOutMoney);

      await this.walletRepo.save(wallet, client);
      await this.betRepo.update(bet, client);

      // Append-only ledger
      await client.query(
        `INSERT INTO transactions (idempotency_key, player_id, bet_id, type, amount, balance_after)
         VALUES ($1, $2, $3, 'cashout', $4, $5)`,
        [idempotencyKey, wallet.id, bet.id, cashOutValue, wallet.balance.amount]
      );

      const response: CashOutResponse = {
        reserveId: request.reserveId,
        status: "cashed_out",
        cashOutAmount: cashOutValue,
        balanceAfter: wallet.balance.amount,
      };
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
