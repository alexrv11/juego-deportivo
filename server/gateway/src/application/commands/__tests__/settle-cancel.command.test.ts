import { describe, it, expect, vi } from "vitest";
import { SettleBetCommand } from "../settle-bet.command";
import { CancelBetCommand } from "../cancel-bet.command";
import { PlayerWallet } from "../../../domain/wallet/entities/player-wallet";
import { Bet } from "../../../domain/betting/entities/bet";
import { BetSelection } from "../../../domain/betting/entities/bet-selection";
import { Odds } from "../../../domain/betting/value-objects/odds";
import { ReserveId } from "../../../domain/betting/value-objects/reserve-id";
import { Money } from "../../../domain/wallet/value-objects/money";
import { BetStatus } from "../../../domain/betting/value-objects/bet-status";
import type { WalletRepository } from "../../../domain/wallet/repositories/wallet-repository";
import type { BetRepository } from "../../../domain/betting/repositories/bet-repository";
import type { IdempotencyService, ClaimResult } from "../../services/idempotency.service";
import type { EventBus } from "../../../infrastructure/messaging/event-bus";

function mockPoolClient() {
  return {
    query: vi.fn().mockResolvedValue({ rows: [], rowCount: 0 }),
    release: vi.fn(),
  };
}

function mockPool(client = mockPoolClient()) {
  return { connect: vi.fn().mockResolvedValue(client) } as any;
}

function mockIdempotency(result: ClaimResult = { status: "claimed" }): IdempotencyService {
  return {
    claim: vi.fn().mockResolvedValue(result),
    complete: vi.fn().mockResolvedValue(undefined),
    fail: vi.fn().mockResolvedValue(undefined),
  };
}

function mockEventBus(): EventBus {
  return { publish: vi.fn(), subscribe: vi.fn() } as any;
}

function makeReservedBet(playerId = "uuid-1"): Bet {
  return Bet.place(
    "bet-1",
    ReserveId.create("rsv-123"),
    playerId,
    Money.create(100, "USD"),
    Money.create(250, "USD"),
    [new BetSelection("sel-1", "evt-1", "Match Winner", "Home", Odds.create(2.5), false)]
  );
}

function makeTerminalBet(status: "won" | "lost" | "cancelled"): Bet {
  const bet = makeReservedBet();
  if (status === "won") bet.settleWin(Money.create(250, "USD"));
  else if (status === "lost") bet.settleLoss();
  else bet.cancel();
  bet.clearEvents();
  return bet;
}

// ==============================================================
// SETTLE COMMAND TESTS
// ==============================================================
describe("SettleBetCommand — Duplicate Charge & Balance Safety", () => {
  it("returns cached response on duplicate settle (idempotency)", async () => {
    const cached = { reserveId: "rsv-123", status: "settled", balanceAfter: 1250 };
    const betRepo: BetRepository = {
      findByReserveId: vi.fn(),
      save: vi.fn(),
      update: vi.fn(),
      recentStakesByPlayer: vi.fn(),
      sumActiveExposureByPlayer: vi.fn(),
      sumExposureByPlayerAndEvent: vi.fn(),
      winLossCountByPlayer: vi.fn(),
    } as any;

    const cmd = new SettleBetCommand(
      mockPool(),
      { findByPlayerIdForUpdate: vi.fn(), save: vi.fn() } as any,
      betRepo,
      mockIdempotency({ status: "completed", response: cached }),
      mockEventBus()
    );

    const result = await cmd.execute({
      source: "simulator",
      playerId: "player-001",
      reserveId: "rsv-123",
      result: "won",
      payout: "250",
    });

    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value).toEqual(cached);
    // betRepo should NOT have been called — no duplicate settlement
    expect(betRepo.findByReserveId).not.toHaveBeenCalled();
  });

  it("credits payout to wallet on win settlement", async () => {
    const wallet = PlayerWallet.fromPersistence("uuid-1", 900, "USD", "uuid-1");
    const bet = makeReservedBet("uuid-1");
    bet.confirm();
    bet.clearEvents();

    const walletRepo: WalletRepository = {
      findByPlayerIdForUpdate: vi.fn().mockResolvedValue(wallet),
      save: vi.fn().mockResolvedValue(undefined),
    };
    const betRepo = {
      findByReserveId: vi.fn().mockResolvedValue(bet),
      update: vi.fn().mockResolvedValue(undefined),
    } as any;

    const cmd = new SettleBetCommand(
      mockPool(),
      walletRepo,
      betRepo,
      mockIdempotency(),
      mockEventBus()
    );

    const result = await cmd.execute({
      source: "simulator",
      playerId: "player-001",
      reserveId: "rsv-123",
      result: "won",
      payout: "250",
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.status).toBe("settled");
      expect(result.value.balanceAfter).toBe(1150); // 900 + 250
    }
    expect(wallet.balance.amount).toBe(1150);
    expect(walletRepo.save).toHaveBeenCalled();
  });

  it("does not modify wallet on loss settlement", async () => {
    const bet = makeReservedBet();
    bet.confirm();
    bet.clearEvents();

    const wallet = PlayerWallet.fromPersistence("uuid-1", 1000, "USD", "player-001");
    const walletRepo: WalletRepository = {
      findByPlayerIdForUpdate: vi.fn().mockResolvedValue(wallet),
      save: vi.fn(),
    };
    const betRepo = {
      findByReserveId: vi.fn().mockResolvedValue(bet),
      update: vi.fn().mockResolvedValue(undefined),
    } as any;

    const cmd = new SettleBetCommand(
      mockPool(),
      walletRepo,
      betRepo,
      mockIdempotency(),
      mockEventBus()
    );

    const result = await cmd.execute({
      source: "simulator",
      playerId: "player-001",
      reserveId: "rsv-123",
      result: "lost",
    });

    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.status).toBe("settled");
    // Wallet fetched for ledger entry but not saved (no balance change)
    expect(walletRepo.findByPlayerIdForUpdate).toHaveBeenCalledOnce();
    expect(walletRepo.save).not.toHaveBeenCalled();
  });

  it("rejects settle on terminal bet (prevents double settlement)", async () => {
    const bet = makeTerminalBet("won");
    const betRepo = {
      findByReserveId: vi.fn().mockResolvedValue(bet),
      update: vi.fn(),
    } as any;

    const cmd = new SettleBetCommand(
      mockPool(),
      { findByPlayerIdForUpdate: vi.fn(), save: vi.fn() } as any,
      betRepo,
      mockIdempotency(),
      mockEventBus()
    );

    const result = await cmd.execute({
      source: "simulator",
      playerId: "player-001",
      reserveId: "rsv-123",
      result: "won",
      payout: "250",
    });

    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.status).toBe("invalid_state");
    // No wallet modification
    expect(betRepo.update).not.toHaveBeenCalled();
  });

  it("handles out-of-order: settle on RESERVED bet (before debit)", async () => {
    const bet = makeReservedBet("uuid-1"); // status = reserved
    bet.clearEvents();
    const wallet = PlayerWallet.fromPersistence("uuid-1", 900, "USD", "uuid-1");

    const cmd = new SettleBetCommand(
      mockPool(),
      { findByPlayerIdForUpdate: vi.fn().mockResolvedValue(wallet), save: vi.fn() } as any,
      { findByReserveId: vi.fn().mockResolvedValue(bet), update: vi.fn() } as any,
      mockIdempotency(),
      mockEventBus()
    );

    const result = await cmd.execute({
      source: "simulator",
      playerId: "player-001",
      reserveId: "rsv-123",
      result: "won",
      payout: "250",
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.status).toBe("settled");
      expect(result.value.balanceAfter).toBe(1150);
    }
  });
});

// ==============================================================
// CANCEL COMMAND TESTS
// ==============================================================
describe("CancelBetCommand — Funds Restoration & Duplicate Prevention", () => {
  it("returns cached response on duplicate cancel (idempotency)", async () => {
    const cached = { reserveId: "rsv-123", status: "cancelled" };
    const cmd = new CancelBetCommand(
      mockPool(),
      { findByPlayerIdForUpdate: vi.fn(), save: vi.fn() } as any,
      { findByReserveId: vi.fn(), update: vi.fn() } as any,
      mockIdempotency({ status: "completed", response: cached }),
      mockEventBus()
    );

    const result = await cmd.execute({
      source: "simulator",
      playerId: "player-001",
      reserveId: "rsv-123",
    });

    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value).toEqual(cached);
  });

  it("restores funds to wallet on cancel", async () => {
    const wallet = PlayerWallet.fromPersistence("uuid-1", 900, "USD", "uuid-1");
    const bet = makeReservedBet("uuid-1");
    bet.clearEvents();

    const walletRepo: WalletRepository = {
      findByPlayerIdForUpdate: vi.fn().mockResolvedValue(wallet),
      save: vi.fn().mockResolvedValue(undefined),
    };
    const betRepo = {
      findByReserveId: vi.fn().mockResolvedValue(bet),
      update: vi.fn().mockResolvedValue(undefined),
    } as any;

    const cmd = new CancelBetCommand(
      mockPool(),
      walletRepo,
      betRepo,
      mockIdempotency(),
      mockEventBus()
    );

    const result = await cmd.execute({
      source: "simulator",
      playerId: "player-001",
      reserveId: "rsv-123",
    });

    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.status).toBe("cancelled");
    // Balance should be restored: 900 + 100 (stake) = 1000
    expect(wallet.balance.amount).toBe(1000);
    expect(walletRepo.save).toHaveBeenCalled();
  });

  it("rejects cancel on terminal bet (prevents double refund)", async () => {
    const bet = makeTerminalBet("cancelled");
    const walletRepo: WalletRepository = {
      findByPlayerIdForUpdate: vi.fn(),
      save: vi.fn(),
    };
    const cmd = new CancelBetCommand(
      mockPool(),
      walletRepo,
      { findByReserveId: vi.fn().mockResolvedValue(bet), update: vi.fn() } as any,
      mockIdempotency(),
      mockEventBus()
    );

    const result = await cmd.execute({
      source: "simulator",
      playerId: "player-001",
      reserveId: "rsv-123",
    });

    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.status).toBe("invalid_state");
    // Wallet must NOT be touched
    expect(walletRepo.findByPlayerIdForUpdate).not.toHaveBeenCalled();
    expect(walletRepo.save).not.toHaveBeenCalled();
  });

  it("rejects cancel on already-won bet (prevents refund of settled bet)", async () => {
    const bet = makeTerminalBet("won");
    const walletRepo: WalletRepository = {
      findByPlayerIdForUpdate: vi.fn(),
      save: vi.fn(),
    };
    const cmd = new CancelBetCommand(
      mockPool(),
      walletRepo,
      { findByReserveId: vi.fn().mockResolvedValue(bet), update: vi.fn() } as any,
      mockIdempotency(),
      mockEventBus()
    );

    const result = await cmd.execute({
      source: "simulator",
      playerId: "player-001",
      reserveId: "rsv-123",
    });

    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.status).toBe("invalid_state");
    expect(walletRepo.save).not.toHaveBeenCalled();
  });
});
