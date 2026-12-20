import { describe, it, expect } from "vitest";
import { RiskEvaluator } from "../services/risk-evaluator";
import { RiskRule } from "../entities/risk-rule";
import type { PolicyContext } from "../policies/policy";

function baseContext(overrides: Partial<PolicyContext> = {}): PolicyContext {
  return {
    playerId: "player-1",
    riskLevel: "LOW",
    stake: 100,
    potentialPayout: 250,
    selections: [{ eventId: "evt-1", odds: 2.5, isLive: false }],
    recentBets: [],
    recentWins: 0,
    recentTotal: 0,
    activeExposure: 0,
    eventExposure: {},
    ...overrides,
  };
}

function defaultRules(): RiskRule[] {
  return [
    new RiskRule("r1", "MAX_STAKE", "Max Stake LOW", "LOW", 500, true),
    new RiskRule("r2", "MAX_STAKE", "Max Stake MEDIUM", "MEDIUM", 200, true),
    new RiskRule("r3", "MAX_STAKE", "Max Stake HIGH", "HIGH", 50, true),
    new RiskRule("r4", "MAX_EXPOSURE_PER_EVENT", "Event Exposure LOW", "LOW", 1000, true),
    new RiskRule("r5", "MAX_EXPOSURE_PER_EVENT", "Event Exposure MEDIUM", "MEDIUM", 400, true),
    new RiskRule("r6", "MAX_TOTAL_EXPOSURE", "Total Exposure LOW", "LOW", 5000, true),
    new RiskRule("r7", "MAX_TOTAL_EXPOSURE", "Total Exposure MEDIUM", "MEDIUM", 2000, true),
    new RiskRule("r8", "MAX_BETS_PER_MINUTE", "Velocity LOW", "LOW", 15, true),
    new RiskRule("r9", "MAX_BETS_PER_MINUTE", "Velocity MEDIUM", "MEDIUM", 10, true),
    new RiskRule("r10", "MAX_LIVE_STAKE", "Live Stake LOW", "LOW", 300, true),
    new RiskRule("r11", "MAX_LIVE_STAKE", "Live Stake MEDIUM", "MEDIUM", 100, true),
    new RiskRule("r12", "MAX_PAYOUT", "Max Payout LOW", "LOW", 10000, true),
    new RiskRule("r13", "MAX_PAYOUT", "Max Payout MEDIUM", "MEDIUM", 4000, true),
  ];
}

describe("RiskEvaluator — Risk Rule Enforcement (Auto-Fail)", () => {
  const evaluator = new RiskEvaluator();
  const rules = defaultRules();

  it("accepts a normal bet under all limits", () => {
    const result = evaluator.evaluate(baseContext(), rules);
    expect(result.accepted).toBe(true);
    expect(result.signals).toHaveLength(0);
  });

  // --- BLOCKED player ---
  it("rejects BLOCKED player immediately without evaluating policies", () => {
    const result = evaluator.evaluate(baseContext({ riskLevel: "BLOCKED" }), rules);
    expect(result.accepted).toBe(false);
    expect(result.reason).toBe("Player is blocked");
  });

  // --- MAX_STAKE ---
  it("rejects when stake exceeds MAX_STAKE for LOW level", () => {
    const result = evaluator.evaluate(baseContext({ stake: 600 }), rules);
    expect(result.accepted).toBe(false);
    expect(result.signals.some((s) => s.code === "MAX_STAKE")).toBe(true);
  });

  it("rejects when stake exceeds MAX_STAKE for MEDIUM level (lower limit)", () => {
    const result = evaluator.evaluate(baseContext({ riskLevel: "MEDIUM", stake: 250 }), rules);
    expect(result.accepted).toBe(false);
    expect(result.signals.some((s) => s.code === "MAX_STAKE")).toBe(true);
  });

  it("accepts stake at exact limit", () => {
    const result = evaluator.evaluate(baseContext({ stake: 500 }), rules);
    expect(result.accepted).toBe(true);
  });

  // --- MAX_PAYOUT ---
  it("rejects when potential payout exceeds MAX_PAYOUT", () => {
    const result = evaluator.evaluate(baseContext({ potentialPayout: 15000 }), rules);
    expect(result.accepted).toBe(false);
    expect(result.signals.some((s) => s.code === "MAX_PAYOUT")).toBe(true);
  });

  // --- VELOCITY ---
  it("rejects when bet velocity exceeds limit", () => {
    const now = new Date();
    const recentBets = Array.from({ length: 15 }, (_, i) => ({
      stake: 50,
      createdAt: new Date(now.getTime() - i * 3000), // 15 bets in last 45s
      eventId: "evt-1",
    }));
    const result = evaluator.evaluate(baseContext({ recentBets }), rules);
    expect(result.accepted).toBe(false);
    expect(result.signals.some((s) => s.code === "VELOCITY")).toBe(true);
  });

  it("accepts when bets are outside the 1-minute window", () => {
    const recentBets = Array.from({ length: 20 }, (_, i) => ({
      stake: 50,
      createdAt: new Date(Date.now() - 120_000 - i * 1000), // all >2 min ago
      eventId: "evt-1",
    }));
    const result = evaluator.evaluate(baseContext({ recentBets }), rules);
    // VELOCITY should not fire since bets are old
    expect(result.signals.some((s) => s.code === "VELOCITY")).toBe(false);
  });

  // --- EVENT_CONCENTRATION ---
  it("rejects when event exposure exceeds limit", () => {
    const result = evaluator.evaluate(
      baseContext({ stake: 200, eventExposure: { "evt-1": 900 } }),
      rules
    );
    expect(result.accepted).toBe(false);
    expect(result.signals.some((s) => s.code === "EVENT_CONCENTRATION")).toBe(true);
  });

  // --- TOTAL_EXPOSURE ---
  it("rejects when total exposure exceeds limit", () => {
    const result = evaluator.evaluate(baseContext({ activeExposure: 4950, stake: 100 }), rules);
    expect(result.accepted).toBe(false);
    expect(result.signals.some((s) => s.code === "TOTAL_EXPOSURE")).toBe(true);
  });

  // --- LIVE_BET_LIMIT ---
  it("rejects live bet when stake exceeds live limit", () => {
    const result = evaluator.evaluate(
      baseContext({
        stake: 400,
        selections: [{ eventId: "evt-1", odds: 2.5, isLive: true }],
      }),
      rules
    );
    expect(result.accepted).toBe(false);
    expect(result.signals.some((s) => s.code === "LIVE_BET_LIMIT")).toBe(true);
  });

  it("does not apply live limit to non-live bets", () => {
    const result = evaluator.evaluate(
      baseContext({
        stake: 400,
        selections: [{ eventId: "evt-1", odds: 2.5, isLive: false }],
      }),
      rules
    );
    // 400 < 500 (MAX_STAKE for LOW), no live check
    expect(result.signals.some((s) => s.code === "LIVE_BET_LIMIT")).toBe(false);
  });

  // --- STAKE_ESCALATION (warning, does not reject) ---
  it("emits STAKE_ESCALATION warning but still accepts", () => {
    const recentBets = Array.from({ length: 5 }, () => ({
      stake: 10,
      createdAt: new Date(Date.now() - 120_000),
      eventId: "evt-1",
    }));
    // Current stake = 100, avg = 10, ratio = 10 > 3 threshold
    const result = evaluator.evaluate(baseContext({ recentBets }), rules);
    expect(result.accepted).toBe(true); // warning only
    expect(result.signals.some((s) => s.code === "STAKE_ESCALATION" && s.severity === "warning")).toBe(true);
  });

  // --- WIN_RATE_ANOMALY (warning, does not reject) ---
  it("emits WIN_RATE_ANOMALY warning but still accepts", () => {
    const result = evaluator.evaluate(
      baseContext({ recentWins: 9, recentTotal: 10 }),
      rules
    );
    expect(result.accepted).toBe(true); // warning only
    expect(result.signals.some((s) => s.code === "WIN_RATE_ANOMALY" && s.severity === "warning")).toBe(true);
  });

  it("does not emit WIN_RATE_ANOMALY when sample size is small", () => {
    const result = evaluator.evaluate(
      baseContext({ recentWins: 5, recentTotal: 5 }),
      rules
    );
    expect(result.signals.some((s) => s.code === "WIN_RATE_ANOMALY")).toBe(false);
  });

  // --- MULTIPLE SIGNALS ---
  it("collects multiple signals and rejects if any is critical", () => {
    const result = evaluator.evaluate(
      baseContext({
        stake: 600, // exceeds MAX_STAKE
        potentialPayout: 15000, // exceeds MAX_PAYOUT
      }),
      rules
    );
    expect(result.accepted).toBe(false);
    const codes = result.signals.map((s) => s.code);
    expect(codes).toContain("MAX_STAKE");
    expect(codes).toContain("MAX_PAYOUT");
  });

  // --- RISK LEVEL ESCALATION ---
  it("applies stricter limits for higher risk levels", () => {
    // LOW: MAX_STAKE = 500 → 250 is OK
    const lowResult = evaluator.evaluate(baseContext({ stake: 250 }), rules);
    expect(lowResult.accepted).toBe(true);

    // MEDIUM: MAX_STAKE = 200 → 250 is rejected
    const medResult = evaluator.evaluate(baseContext({ riskLevel: "MEDIUM", stake: 250 }), rules);
    expect(medResult.accepted).toBe(false);
  });

  // --- INACTIVE RULES ---
  it("ignores inactive rules", () => {
    const rulesWithInactive = [
      new RiskRule("r1", "MAX_STAKE", "Max Stake LOW", "LOW", 50, false), // inactive
    ];
    // stake=100 would exceed the rule (50), but rule is inactive
    const result = evaluator.evaluate(baseContext({ stake: 100 }), rulesWithInactive);
    // No matching active rule → no signal
    expect(result.signals.some((s) => s.code === "MAX_STAKE")).toBe(false);
  });
});
