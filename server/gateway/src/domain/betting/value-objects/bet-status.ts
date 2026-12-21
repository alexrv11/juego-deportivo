const VALID_TRANSITIONS: Record<string, string[]> = {
  reserved: ["debited", "won", "lost", "cancelled", "cashed_out"],
  debited: ["won", "lost", "cancelled", "cashed_out"],
  won: [],
  lost: [],
  cancelled: [],
  cashed_out: [],
  rejected: [],
};

export type BetStatusValue =
  | "reserved"
  | "debited"
  | "won"
  | "lost"
  | "cancelled"
  | "cashed_out"
  | "rejected";

export class BetStatus {
  constructor(public readonly value: BetStatusValue) {}

  canTransitionTo(next: BetStatusValue): boolean {
    return (VALID_TRANSITIONS[this.value] ?? []).includes(next);
  }

  transitionTo(next: BetStatusValue): BetStatus {
    if (!this.canTransitionTo(next)) {
      throw new InvalidBetTransitionError(this.value, next);
    }
    return new BetStatus(next);
  }

  get isTerminal(): boolean {
    return ["won", "lost", "cancelled", "cashed_out", "rejected"].includes(this.value);
  }

  get isActive(): boolean {
    return ["reserved", "debited"].includes(this.value);
  }

  static RESERVED = new BetStatus("reserved");
  static REJECTED = new BetStatus("rejected");
}

export class InvalidBetTransitionError extends Error {
  constructor(from: string, to: string) {
    super(`Invalid bet transition: ${from} → ${to}`);
    this.name = "InvalidBetTransitionError";
  }
}
