import { ValueObject } from "../../shared/value-object";

export class Odds extends ValueObject<number> {
  protected validate(value: number): void {
    if (value < 1.0) {
      throw new Error(`Odds must be >= 1.0, got ${value}`);
    }
  }

  static create(value: number): Odds {
    return new Odds(value);
  }

  static fromString(value: string): Odds {
    return new Odds(parseFloat(value));
  }

  multiply(other: Odds): Odds {
    return Odds.create(this.value * other.value);
  }
}
