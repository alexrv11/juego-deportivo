import { AggregateRoot } from "../../shared/aggregate-root";
import { createEvent } from "../../shared/domain-event";
import { Money } from "../value-objects/money";
import { InsufficientFundsError } from "../errors";

export class PlayerWallet extends AggregateRoot<string> {
  constructor(
    id: string,
    private _balance: Money,
    public readonly playerId: string
  ) {
    super(id);
  }

  get balance(): Money {
    return this._balance;
  }

  reserve(amount: Money): void {
    if (!this._balance.isGreaterThanOrEqual(amount)) {
      throw new InsufficientFundsError(this.playerId, amount.amount, this._balance.amount);
    }
    this._balance = this._balance.subtract(amount);

    this.addEvent(
      createEvent("BalanceReserved", {
        playerId: this.playerId,
        amount: amount.amount,
        currency: amount.currency,
        balanceAfter: this._balance.amount,
      })
    );
  }

  settle(payout: Money): void {
    this._balance = this._balance.add(payout);

    this.addEvent(
      createEvent("BalanceSettled", {
        playerId: this.playerId,
        payout: payout.amount,
        balanceAfter: this._balance.amount,
      })
    );
  }

  release(amount: Money): void {
    this._balance = this._balance.add(amount);

    this.addEvent(
      createEvent("BalanceReleased", {
        playerId: this.playerId,
        amount: amount.amount,
        balanceAfter: this._balance.amount,
      })
    );
  }

  static fromPersistence(id: string, balance: number, currency: string, playerId: string): PlayerWallet {
    return new PlayerWallet(id, Money.create(balance, currency), playerId);
  }
}
