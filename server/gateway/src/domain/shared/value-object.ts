export abstract class ValueObject<T> {
  constructor(public readonly value: T) {
    this.validate(value);
  }

  protected abstract validate(value: T): void;

  equals(other: ValueObject<T>): boolean {
    return JSON.stringify(this.value) === JSON.stringify(other.value);
  }
}
