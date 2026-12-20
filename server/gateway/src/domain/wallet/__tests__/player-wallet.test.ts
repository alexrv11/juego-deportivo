import { describe, it, expect } from "vitest";
import { PlayerWallet } from "../entities/player-wallet";
import { Money } from "../value-objects/money";
import { InsufficientFundsError } from "../errors";

describe("PlayerWallet — Negative Balance Prevention (Auto-Fail)", () => {
  function walletWith(balance: number): PlayerWallet {
    return PlayerWallet.fromPersistence("wallet-1", balance, "USD", "player-1");
  }

  it("reserves funds when balance is sufficient", () => {
    const wallet = walletWith(1000);
    wallet.reserve(Money.create(300, "USD"));
    expect(wallet.balance.amount).toBe(700);
  });

  it("throws InsufficientFundsError when stake exceeds balance", () => {
    const wallet = walletWith(100);
    expect(() => wallet.reserve(Money.create(200, "USD"))).toThrow(InsufficientFundsError);
  });

  it("throws when reserve exactly exceeds balance by 0.01", () => {
    const wallet = walletWith(99.99);
    expect(() => wallet.reserve(Money.create(100, "USD"))).toThrow(InsufficientFundsError);
  });

  it("allows reserve when balance equals stake exactly", () => {
    const wallet = walletWith(500);
    wallet.reserve(Money.create(500, "USD"));
    expect(wallet.balance.amount).toBe(0);
  });

  it("prevents second reserve when funds were already committed", () => {
    const wallet = walletWith(500);
    wallet.reserve(Money.create(300, "USD"));
    expect(() => wallet.reserve(Money.create(300, "USD"))).toThrow(InsufficientFundsError);
  });

  it("successive reserves deplete the balance correctly", () => {
    const wallet = walletWith(1000);
    wallet.reserve(Money.create(400, "USD"));
    wallet.reserve(Money.create(400, "USD"));
    expect(wallet.balance.amount).toBe(200);
    expect(() => wallet.reserve(Money.create(300, "USD"))).toThrow(InsufficientFundsError);
  });

  it("settle adds payout to balance", () => {
    const wallet = walletWith(500);
    wallet.reserve(Money.create(100, "USD"));
    wallet.settle(Money.create(250, "USD"));
    expect(wallet.balance.amount).toBe(650);
  });

  it("release restores reserved funds", () => {
    const wallet = walletWith(500);
    wallet.reserve(Money.create(200, "USD"));
    expect(wallet.balance.amount).toBe(300);
    wallet.release(Money.create(200, "USD"));
    expect(wallet.balance.amount).toBe(500);
  });

  it("emits BalanceReserved event on reserve", () => {
    const wallet = walletWith(1000);
    wallet.reserve(Money.create(100, "USD"));
    const events = wallet.domainEvents;
    expect(events).toHaveLength(1);
    expect(events[0]!.name).toBe("BalanceReserved");
    expect(events[0]!.payload).toMatchObject({
      playerId: "player-1",
      amount: 100,
      balanceAfter: 900,
    });
  });
});

describe("Money — Value Object Integrity", () => {
  it("rejects negative amounts", () => {
    expect(() => Money.create(-1, "USD")).toThrow("Money amount cannot be negative");
  });

  it("rejects invalid currency codes", () => {
    expect(() => Money.create(100, "US")).toThrow("Currency must be a 3-letter code");
  });

  it("prevents cross-currency arithmetic", () => {
    const usd = Money.create(100, "USD");
    const eur = Money.create(50, "EUR");
    expect(() => usd.subtract(eur)).toThrow("Currency mismatch");
  });

  it("subtract resulting in negative throws on Money.create", () => {
    const a = Money.create(50, "USD");
    const b = Money.create(100, "USD");
    // subtract returns Money.create which calls validate — negative rejected
    expect(() => a.subtract(b)).toThrow("Money amount cannot be negative");
  });
});
