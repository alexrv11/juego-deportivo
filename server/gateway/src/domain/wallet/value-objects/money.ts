import { ValueObject } from "../../shared/value-object";

interface MoneyProps {
  amount: number;
  currency: string;
}

export class Money extends ValueObject<MoneyProps> {
  get amount(): number {
    return this.value.amount;
  }

  get currency(): string {
    return this.value.currency;
  }

  protected validate(value: MoneyProps): void {
    if (value.amount < 0) {
      throw new Error("Money amount cannot be negative");
    }
    if (!value.currency || value.currency.length !== 3) {
      throw new Error("Currency must be a 3-letter code");
    }
  }

  static create(amount: number, currency: string): Money {
    return new Money({ amount, currency });
  }

  add(other: Money): Money {
    this.assertSameCurrency(other);
    return Money.create(this.amount + other.amount, this.currency);
  }

  subtract(other: Money): Money {
    this.assertSameCurrency(other);
    return Money.create(this.amount - other.amount, this.currency);
  }

  isGreaterThanOrEqual(other: Money): boolean {
    this.assertSameCurrency(other);
    return this.amount >= other.amount;
  }

  private assertSameCurrency(other: Money): void {
    if (this.currency !== other.currency) {
      throw new Error(`Currency mismatch: ${this.currency} vs ${other.currency}`);
    }
  }
}
