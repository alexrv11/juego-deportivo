import { AggregateRoot } from "../../shared/aggregate-root";
import { createEvent } from "../../shared/domain-event";
import { Money } from "../../wallet/value-objects/money";
import { ReserveId } from "../value-objects/reserve-id";
import { BetStatus } from "../value-objects/bet-status";
import type { BetSelection } from "./bet-selection";

export class Bet extends AggregateRoot<string> {
  constructor(
    id: string,
    public readonly reserveId: ReserveId,
    public readonly playerId: string,
    public readonly stake: Money,
    public readonly potentialPayout: Money,
    private _status: BetStatus,
    public readonly selections: BetSelection[],
    public readonly decisionReason: string | null,
    public readonly createdAt: Date
  ) {
    super(id);
  }

  get status(): BetStatus {
    return this._status;
  }

  confirm(): void {
    this._status = this._status.transitionTo("debited");
    this.addEvent(
      createEvent("BetConfirmed", {
        betId: this.id,
        reserveId: this.reserveId.value,
        playerId: this.playerId,
      })
    );
  }

  settleWin(payout: Money): void {
    this._status = this._status.transitionTo("won");
    this.addEvent(
      createEvent("BetWon", {
        betId: this.id,
        reserveId: this.reserveId.value,
        playerId: this.playerId,
        payout: payout.amount,
      })
    );
  }

  settleLoss(): void {
    this._status = this._status.transitionTo("lost");
    this.addEvent(
      createEvent("BetLost", {
        betId: this.id,
        reserveId: this.reserveId.value,
        playerId: this.playerId,
      })
    );
  }

  cancel(): void {
    this._status = this._status.transitionTo("cancelled");
    this.addEvent(
      createEvent("BetCancelled", {
        betId: this.id,
        reserveId: this.reserveId.value,
        playerId: this.playerId,
        stake: this.stake.amount,
      })
    );
  }

  cashOut(cashOutAmount: Money): void {
    this._status = this._status.transitionTo("cashed_out");
    this.addEvent(
      createEvent("BetCashedOut", {
        betId: this.id,
        reserveId: this.reserveId.value,
        playerId: this.playerId,
        stake: this.stake.amount,
        cashOutAmount: cashOutAmount.amount,
      })
    );
  }

  static place(
    id: string,
    reserveId: ReserveId,
    playerId: string,
    stake: Money,
    potentialPayout: Money,
    selections: BetSelection[]
  ): Bet {
    const bet = new Bet(
      id,
      reserveId,
      playerId,
      stake,
      potentialPayout,
      BetStatus.RESERVED,
      selections,
      null,
      new Date()
    );

    bet.addEvent(
      createEvent("BetPlaced", {
        betId: id,
        reserveId: reserveId.value,
        playerId,
        stake: stake.amount,
        potentialPayout: potentialPayout.amount,
        selectionsCount: selections.length,
        hasLive: selections.some((s) => s.isLive),
      })
    );

    return bet;
  }

  static reject(
    id: string,
    reserveId: ReserveId,
    playerId: string,
    stake: Money,
    potentialPayout: Money,
    selections: BetSelection[],
    reason: string
  ): Bet {
    return new Bet(
      id,
      reserveId,
      playerId,
      stake,
      potentialPayout,
      BetStatus.REJECTED,
      selections,
      reason,
      new Date()
    );
  }
}
