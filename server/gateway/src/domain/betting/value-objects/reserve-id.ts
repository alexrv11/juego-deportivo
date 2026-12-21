import { ValueObject } from "../../shared/value-object";

export class ReserveId extends ValueObject<string> {
  protected validate(value: string): void {
    if (!value || value.trim().length === 0) {
      throw new Error("ReserveId cannot be empty");
    }
  }

  static create(value: string): ReserveId {
    return new ReserveId(value);
  }

  idempotencyKeyFor(operation: "reserve" | "debit" | "settle" | "cancel" | "cashout"): string {
    return operation === "reserve" ? this.value : `${operation}:${this.value}`;
  }
}
