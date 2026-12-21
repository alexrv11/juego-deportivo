import type { Pool } from "pg";
import { Money } from "../../domain/wallet/value-objects/money";
import { ReserveId } from "../../domain/betting/value-objects/reserve-id";
import { Bet } from "../../domain/betting/entities/bet";
import { BetSelection } from "../../domain/betting/entities/bet-selection";
import { Odds } from "../../domain/betting/value-objects/odds";
import { RiskEvaluator } from "../../domain/risk/services/risk-evaluator";
import { InsufficientFundsError } from "../../domain/wallet/errors";
import type { WalletRepository } from "../../domain/wallet/repositories/wallet-repository";
import type { BetRepository } from "../../domain/betting/repositories/bet-repository";
import type { RiskRepository } from "../../domain/risk/repositories/risk-repository";
import type { IdempotencyService } from "../services/idempotency.service";
import type { EventBus } from "../../infrastructure/messaging/event-bus";
import type { ReserveRequest, ReserveResponse } from "@cashbet/types";
import { ok, fail, type Result } from "../../domain/shared/result";
import { fingerprint } from "../services/fingerprint";

export class ReserveBetCommand {
  private riskEvaluator = new RiskEvaluator();

  constructor(
    private pool: Pool,
    private walletRepo: WalletRepository,
    private betRepo: BetRepository,
    private riskRepo: RiskRepository,
    private idempotency: IdempotencyService,
    private eventBus: EventBus
  ) {}

  async execute(request: ReserveRequest): Promise<Result<ReserveResponse, Error>> {
    const reserveId = ReserveId.create(request.reserveId);
    const idempotencyKey = reserveId.idempotencyKeyFor("reserve");
    const fp = fingerprint(request as unknown as Record<string, unknown>);

    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");

      const claim = await this.idempotency.claim(request.playerId, idempotencyKey, request.source, fp, client);

      if (claim.status === "completed") {
        await client.query("COMMIT");
        return ok(claim.response as ReserveResponse);
      }

      if (claim.status === "in_progress") {
        await client.query("ROLLBACK");
        return fail(new Error("Request is already being processed. Retry later."));
      }

      if (claim.status === "fingerprint_mismatch") {
        await client.query("ROLLBACK");
        return fail(new Error("Idempotency key reused with different request parameters."));
      }

      // claim.status === "claimed" — proceed with the operation
      const wallet = await this.walletRepo.findByPlayerIdForUpdate(request.playerId, client);
      if (!wallet) {
        await this.idempotency.fail(request.playerId, idempotencyKey, client);
        await client.query("ROLLBACK");
        return fail(new Error(`Player ${request.playerId} not found`));
      }

      const stake = Money.create(parseFloat(request.stake), request.currency);
      const payout = Money.create(parseFloat(request.potentialPayout), request.currency);

      const internalPlayerId = wallet.id;

      const riskProfile = await this.riskRepo.findProfileByPlayerId(request.playerId, client);
      const rules = await this.riskRepo.findActiveRules();

      const betHistory = await this.betRepo.recentStakesByPlayer(internalPlayerId, 20, client);
      const exposure = await this.betRepo.sumActiveExposureByPlayer(internalPlayerId, client);
      const eventExposure = await this.betRepo.sumExposureByPlayerAndEvent(internalPlayerId, client);
      const winLoss = await this.betRepo.winLossCountByPlayer(internalPlayerId, 50, client);

      const evaluation = this.riskEvaluator.evaluate(
        {
          playerId: request.playerId,
          riskLevel: riskProfile?.level.value ?? "LOW",
          stake: stake.amount,
          potentialPayout: payout.amount,
          selections: request.selections.map((s) => ({
            eventId: s.eventId,
            odds: parseFloat(s.odds),
            isLive: s.isLive,
          })),
          recentBets: betHistory,
          recentWins: winLoss.wins,
          recentTotal: winLoss.total,
          activeExposure: exposure,
          eventExposure,
        },
        rules.map((r) => r)
      );

      const selections = request.selections.map(
        (s) =>
          new BetSelection(
            crypto.randomUUID(),
            s.eventId,
            s.market,
            null,
            Odds.fromString(s.odds),
            s.isLive
          )
      );

      let bet: Bet;
      let response: ReserveResponse;

      if (!evaluation.accepted) {
        bet = Bet.reject(
          crypto.randomUUID(),
          reserveId,
          internalPlayerId,
          stake,
          payout,
          selections,
          evaluation.reason
        );

        response = {
          reserveId: request.reserveId,
          status: "rejected",
          reason: evaluation.reason,
          signals: evaluation.signals.map((s) => ({ code: s.code, severity: s.severity })),
        };
      } else {
        try {
          wallet.reserve(stake);
        } catch (e) {
          if (e instanceof InsufficientFundsError) {
            bet = Bet.reject(
              crypto.randomUUID(),
              reserveId,
              internalPlayerId,
              stake,
              payout,
              selections,
              "Insufficient funds"
            );

            response = {
              reserveId: request.reserveId,
              status: "rejected",
              reason: "Insufficient funds",
            };

            await this.betRepo.save(bet, client);
            await this.idempotency.complete(request.playerId, idempotencyKey, 200, response, client);
            await client.query("COMMIT");
            return ok(response);
          }
          throw e;
        }

        bet = Bet.place(
          crypto.randomUUID(),
          reserveId,
          internalPlayerId,
          stake,
          payout,
          selections
        );

        await this.walletRepo.save(wallet, client);

        response = {
          reserveId: request.reserveId,
          status: "accepted",
        };
      }

      await this.betRepo.save(bet, client);

      // Append-only ledger entry for accepted reserves
      if (response.status === "accepted") {
        await client.query(
          `INSERT INTO transactions (idempotency_key, player_id, bet_id, type, amount, balance_after)
           VALUES ($1, $2, $3, 'reserve', $4, $5)`,
          [idempotencyKey, wallet!.id, bet.id, -stake.amount, wallet!.balance.amount]
        );
      }

      if (evaluation.signals.length > 0) {
        await this.riskRepo.saveSignals(bet.id, internalPlayerId, evaluation.signals, client);
      }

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
