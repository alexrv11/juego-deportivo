import { describe, it, expect, vi, beforeEach } from "vitest";
import { ReserveBetCommand } from "../reserve-bet.command";
import { PlayerWallet } from "../../../domain/wallet/entities/player-wallet";
import { Bet } from "../../../domain/betting/entities/bet";
import { BetSelection } from "../../../domain/betting/entities/bet-selection";
import { Odds } from "../../../domain/betting/value-objects/odds";
import { ReserveId } from "../../../domain/betting/value-objects/reserve-id";
import { Money } from "../../../domain/wallet/value-objects/money";
import { BetStatus } from "../../../domain/betting/value-objects/bet-status";
import { RiskRule } from "../../../domain/risk/entities/risk-rule";
import type { WalletRepository } from "../../../domain/wallet/repositories/wallet-repository";
import type { BetRepository } from "../../../domain/betting/repositories/bet-repository";
import type { RiskRepository } from "../../../domain/risk/repositories/risk-repository";
import type { IdempotencyService, ClaimResult } from "../../services/idempotency.service";
import type { EventBus } from "../../../infrastructure/messaging/event-bus";
import type { ReserveRequest } from "@cashbet/types";

// --- Mock factories ---
function mockPoolClient() {
  return {
    query: vi.fn().mockResolvedValue({ rows: [], rowCount: 0 }),
    release: vi.fn(),
  };
}

function mockPool(client = mockPoolClient()) {
  return { connect: vi.fn().mockResolvedValue(client) } as any;
}

function mockWalletRepo(wallet: PlayerWallet | null = null): WalletRepository {
  return {
    findByPlayerIdForUpdate: vi.fn().mockResolvedValue(wallet),
    save: vi.fn().mockResolvedValue(undefined),
  };
}

function mockBetRepo(): BetRepository {
  return {
    findByReserveId: vi.fn().mockResolvedValue(null),
    save: vi.fn().mockResolvedValue(undefined),
    update: vi.fn().mockResolvedValue(undefined),
    countRecentByPlayer: vi.fn().mockResolvedValue(0),
    recentStakesByPlayer: vi.fn().mockResolvedValue([]),
    sumActiveExposureByPlayer: vi.fn().mockResolvedValue(0),
    sumExposureByPlayerAndEvent: vi.fn().mockResolvedValue({}),
    winLossCountByPlayer: vi.fn().mockResolvedValue({ wins: 0, total: 0 }),
  };
}

function mockRiskRepo(): RiskRepository {
  return {
    findProfileByPlayerId: vi.fn().mockResolvedValue(null),
    findActiveRules: vi.fn().mockResolvedValue([
      new RiskRule("r1", "MAX_STAKE", "Max Stake LOW", "LOW", 500, true),
      new RiskRule("r2", "MAX_PAYOUT", "Max Payout LOW", "LOW", 10000, true),
      new RiskRule("r3", "MAX_BETS_PER_MINUTE", "Velocity LOW", "LOW", 15, true),
      new RiskRule("r4", "MAX_EXPOSURE_PER_EVENT", "Event Exp LOW", "LOW", 1000, true),
      new RiskRule("r5", "MAX_TOTAL_EXPOSURE", "Total Exp LOW", "LOW", 5000, true),
      new RiskRule("r6", "MAX_LIVE_STAKE", "Live Stake LOW", "LOW", 300, true),
    ]),
    saveSignals: vi.fn().mockResolvedValue(undefined),
  } as any;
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

function validRequest(overrides: Partial<ReserveRequest> = {}): ReserveRequest {
  return {
    source: "simulator",
    playerId: "player-001",
    reserveId: "rsv-123",
    stake: "100",
    potentialPayout: "250",
    currency: "USD",
    selections: [
      { eventId: "evt-1", market: "Match Winner", odds: "2.5", isLive: false },
    ],
    ...overrides,
  };
}

describe("ReserveBetCommand — Auto-Fail Conditions", () => {
  // =====================================================
  // 1. DUPLICATE CHARGE PREVENTION (Idempotency)
  // =====================================================
  describe("Duplicate Charge Prevention", () => {
    it("returns cached response for already-completed idempotency key", async () => {
      const cachedResponse = { reserveId: "rsv-123", status: "accepted" };
      const idempotency = mockIdempotency({ status: "completed", response: cachedResponse });
      const wallet = PlayerWallet.fromPersistence("uuid-1", 1000, "USD", "player-001");
      const cmd = new ReserveBetCommand(
        mockPool(),
        mockWalletRepo(wallet),
        mockBetRepo(),
        mockRiskRepo(),
        idempotency,
        mockEventBus()
      );

      const result = await cmd.execute(validRequest());

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toEqual(cachedResponse);
      }
      // Wallet should NOT have been touched
      expect(mockWalletRepo(wallet).findByPlayerIdForUpdate).not.toHaveBeenCalled;
    });

    it("rejects concurrent duplicate (in_progress)", async () => {
      const idempotency = mockIdempotency({ status: "in_progress" });
      const cmd = new ReserveBetCommand(
        mockPool(),
        mockWalletRepo(),
        mockBetRepo(),
        mockRiskRepo(),
        idempotency,
        mockEventBus()
      );

      const result = await cmd.execute(validRequest());

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.message).toContain("already being processed");
      }
    });

    it("rejects key reuse with different parameters (fingerprint_mismatch)", async () => {
      const idempotency = mockIdempotency({ status: "fingerprint_mismatch" });
      const cmd = new ReserveBetCommand(
        mockPool(),
        mockWalletRepo(),
        mockBetRepo(),
        mockRiskRepo(),
        idempotency,
        mockEventBus()
      );

      const result = await cmd.execute(validRequest());

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.message).toContain("different request parameters");
      }
    });
  });

  // =====================================================
  // 2. NEGATIVE BALANCE PREVENTION
  // =====================================================
  describe("Negative Balance Prevention", () => {
    it("rejects bet when player has insufficient funds", async () => {
      const wallet = PlayerWallet.fromPersistence("uuid-1", 50, "USD", "player-001");
      const walletRepo = mockWalletRepo(wallet);
      const betRepo = mockBetRepo();
      const cmd = new ReserveBetCommand(
        mockPool(),
        walletRepo,
        betRepo,
        mockRiskRepo(),
        mockIdempotency(),
        mockEventBus()
      );

      const result = await cmd.execute(validRequest({ stake: "100" }));

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.status).toBe("rejected");
        expect(result.value.reason).toBe("Insufficient funds");
      }
      // Bet is saved as rejected — no balance change
      expect(betRepo.save).toHaveBeenCalled();
    });

    it("does not deduct balance when bet is risk-rejected", async () => {
      const wallet = PlayerWallet.fromPersistence("uuid-1", 1000, "USD", "player-001");
      const walletRepo = mockWalletRepo(wallet);
      const cmd = new ReserveBetCommand(
        mockPool(),
        walletRepo,
        mockBetRepo(),
        mockRiskRepo(),
        mockIdempotency(),
        mockEventBus()
      );

      // Stake 600 > MAX_STAKE 500 → risk rejection
      const result = await cmd.execute(validRequest({ stake: "600", potentialPayout: "1500" }));

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.status).toBe("rejected");
      }
      // wallet.save should NOT be called — balance untouched
      expect(walletRepo.save).not.toHaveBeenCalled();
    });

    it("deducts balance only on accepted reserve", async () => {
      const wallet = PlayerWallet.fromPersistence("uuid-1", 1000, "USD", "player-001");
      const walletRepo = mockWalletRepo(wallet);
      const cmd = new ReserveBetCommand(
        mockPool(),
        walletRepo,
        mockBetRepo(),
        mockRiskRepo(),
        mockIdempotency(),
        mockEventBus()
      );

      const result = await cmd.execute(validRequest({ stake: "100" }));

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.status).toBe("accepted");
      }
      expect(wallet.balance.amount).toBe(900);
      expect(walletRepo.save).toHaveBeenCalled();
    });
  });

  // =====================================================
  // 3. RISK RULE ENFORCEMENT
  // =====================================================
  describe("Risk Rule Enforcement", () => {
    it("rejects bet exceeding MAX_STAKE", async () => {
      const wallet = PlayerWallet.fromPersistence("uuid-1", 10000, "USD", "player-001");
      const cmd = new ReserveBetCommand(
        mockPool(),
        mockWalletRepo(wallet),
        mockBetRepo(),
        mockRiskRepo(),
        mockIdempotency(),
        mockEventBus()
      );

      const result = await cmd.execute(validRequest({ stake: "600", potentialPayout: "1500" }));

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.status).toBe("rejected");
        expect(result.value.reason).toContain("MAX_STAKE");
        expect(result.value.signals).toBeDefined();
        expect(result.value.signals!.some((s: any) => s.code === "MAX_STAKE")).toBe(true);
      }
    });

    it("rejects bet exceeding MAX_PAYOUT", async () => {
      const wallet = PlayerWallet.fromPersistence("uuid-1", 100000, "USD", "player-001");
      const cmd = new ReserveBetCommand(
        mockPool(),
        mockWalletRepo(wallet),
        mockBetRepo(),
        mockRiskRepo(),
        mockIdempotency(),
        mockEventBus()
      );

      const result = await cmd.execute(
        validRequest({ stake: "500", potentialPayout: "15000" })
      );

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.status).toBe("rejected");
        expect(result.value.reason).toContain("MAX_PAYOUT");
      }
    });

    it("rejects when velocity limit is breached", async () => {
      const wallet = PlayerWallet.fromPersistence("uuid-1", 10000, "USD", "player-001");
      const betRepo = mockBetRepo();
      const now = new Date();
      (betRepo.recentStakesByPlayer as any).mockResolvedValue(
        Array.from({ length: 15 }, (_, i) => ({
          stake: 50,
          createdAt: new Date(now.getTime() - i * 3000),
          eventId: "evt-1",
        }))
      );

      const cmd = new ReserveBetCommand(
        mockPool(),
        mockWalletRepo(wallet),
        betRepo,
        mockRiskRepo(),
        mockIdempotency(),
        mockEventBus()
      );

      const result = await cmd.execute(validRequest());

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.status).toBe("rejected");
        expect(result.value.reason).toContain("VELOCITY");
      }
    });

    it("saves risk signals when bet is rejected by risk engine", async () => {
      const wallet = PlayerWallet.fromPersistence("uuid-1", 10000, "USD", "player-001");
      const riskRepo = mockRiskRepo();
      const cmd = new ReserveBetCommand(
        mockPool(),
        mockWalletRepo(wallet),
        mockBetRepo(),
        riskRepo,
        mockIdempotency(),
        mockEventBus()
      );

      await cmd.execute(validRequest({ stake: "600", potentialPayout: "1500" }));

      expect(riskRepo.saveSignals).toHaveBeenCalled();
    });
  });

  // =====================================================
  // 4. PLAYER NOT FOUND
  // =====================================================
  describe("Edge Cases", () => {
    it("returns error when player wallet not found", async () => {
      const cmd = new ReserveBetCommand(
        mockPool(),
        mockWalletRepo(null), // no wallet
        mockBetRepo(),
        mockRiskRepo(),
        mockIdempotency(),
        mockEventBus()
      );

      const result = await cmd.execute(validRequest());

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.message).toContain("not found");
      }
    });

    it("rolls back transaction on unexpected error", async () => {
      const client = mockPoolClient();
      const pool = mockPool(client);
      const walletRepo = mockWalletRepo();
      (walletRepo.findByPlayerIdForUpdate as any).mockRejectedValue(new Error("DB connection lost"));

      const cmd = new ReserveBetCommand(
        pool,
        walletRepo,
        mockBetRepo(),
        mockRiskRepo(),
        mockIdempotency(),
        mockEventBus()
      );

      await expect(cmd.execute(validRequest())).rejects.toThrow("DB connection lost");
      expect(client.query).toHaveBeenCalledWith("ROLLBACK");
      expect(client.release).toHaveBeenCalled();
    });
  });
});
