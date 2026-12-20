import { describe, it, expect } from "vitest";
import { Bet } from "../entities/bet";
import { BetSelection } from "../entities/bet-selection";
import { BetStatus, InvalidBetTransitionError } from "../value-objects/bet-status";
import { ReserveId } from "../value-objects/reserve-id";
import { Odds } from "../value-objects/odds";
import { Money } from "../../wallet/value-objects/money";

function makeSelection(eventId = "evt-1", isLive = false): BetSelection {
  return new BetSelection("sel-1", eventId, "Match Winner", "Home", Odds.create(2.5), isLive);
}

function placedBet(): Bet {
  return Bet.place(
    "bet-1",
    ReserveId.create("rsv-1"),
    "player-1",
    Money.create(100, "USD"),
    Money.create(250, "USD"),
    [makeSelection()]
  );
}

describe("Bet — State Machine (Prevents Invalid Operations)", () => {
  it("place creates bet in RESERVED status", () => {
    const bet = placedBet();
    expect(bet.status.value).toBe("reserved");
  });

  it("reject creates bet in REJECTED status", () => {
    const bet = Bet.reject(
      "bet-1",
      ReserveId.create("rsv-1"),
      "player-1",
      Money.create(100, "USD"),
      Money.create(250, "USD"),
      [makeSelection()],
      "MAX_STAKE"
    );
    expect(bet.status.value).toBe("rejected");
    expect(bet.decisionReason).toBe("MAX_STAKE");
  });

  it("reserved → debited (confirm)", () => {
    const bet = placedBet();
    bet.confirm();
    expect(bet.status.value).toBe("debited");
  });

  it("reserved → won (out-of-order settle)", () => {
    const bet = placedBet();
    bet.settleWin(Money.create(250, "USD"));
    expect(bet.status.value).toBe("won");
  });

  it("reserved → lost (out-of-order settle)", () => {
    const bet = placedBet();
    bet.settleLoss();
    expect(bet.status.value).toBe("lost");
  });

  it("reserved → cancelled", () => {
    const bet = placedBet();
    bet.cancel();
    expect(bet.status.value).toBe("cancelled");
  });

  it("debited → won", () => {
    const bet = placedBet();
    bet.confirm();
    bet.settleWin(Money.create(250, "USD"));
    expect(bet.status.value).toBe("won");
  });

  it("debited → cancelled", () => {
    const bet = placedBet();
    bet.confirm();
    bet.cancel();
    expect(bet.status.value).toBe("cancelled");
  });

  // Terminal states — no further transitions allowed (prevents duplicate charges)
  it("won → any transition throws", () => {
    const bet = placedBet();
    bet.settleWin(Money.create(250, "USD"));
    expect(() => bet.confirm()).toThrow(InvalidBetTransitionError);
    expect(() => bet.cancel()).toThrow(InvalidBetTransitionError);
    expect(() => bet.settleLoss()).toThrow(InvalidBetTransitionError);
  });

  it("lost → any transition throws", () => {
    const bet = placedBet();
    bet.settleLoss();
    expect(() => bet.confirm()).toThrow(InvalidBetTransitionError);
    expect(() => bet.cancel()).toThrow(InvalidBetTransitionError);
  });

  it("cancelled → any transition throws", () => {
    const bet = placedBet();
    bet.cancel();
    expect(() => bet.confirm()).toThrow(InvalidBetTransitionError);
    expect(() => bet.settleWin(Money.create(250, "USD"))).toThrow(InvalidBetTransitionError);
  });

  it("rejected → any transition throws", () => {
    const bet = Bet.reject(
      "bet-1",
      ReserveId.create("rsv-1"),
      "player-1",
      Money.create(100, "USD"),
      Money.create(250, "USD"),
      [makeSelection()],
      "Risk"
    );
    expect(() => bet.confirm()).toThrow(InvalidBetTransitionError);
    expect(() => bet.cancel()).toThrow(InvalidBetTransitionError);
  });
});

describe("BetStatus — Transition Rules", () => {
  it("reserved can transition to debited, won, lost, cancelled", () => {
    const s = BetStatus.RESERVED;
    expect(s.canTransitionTo("debited")).toBe(true);
    expect(s.canTransitionTo("won")).toBe(true);
    expect(s.canTransitionTo("lost")).toBe(true);
    expect(s.canTransitionTo("cancelled")).toBe(true);
    expect(s.canTransitionTo("reserved")).toBe(false);
    expect(s.canTransitionTo("rejected")).toBe(false);
  });

  it("terminal states have no valid transitions", () => {
    for (const terminal of ["won", "lost", "cancelled", "rejected"] as const) {
      const s = new BetStatus(terminal);
      expect(s.isTerminal).toBe(true);
      expect(s.canTransitionTo("debited")).toBe(false);
      expect(s.canTransitionTo("reserved")).toBe(false);
    }
  });
});
