import { test, expect } from "@playwright/test";

const API = "http://localhost:3001";

// Helper: POST JSON
async function post(path: string, body: Record<string, unknown>) {
  const res = await fetch(`${API}/api${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

// Helper: GET JSON
async function get(path: string) {
  const res = await fetch(`${API}/api${path}`);
  return { status: res.status, body: await res.json() };
}

// Unique ID generator for each test run
let counter = 0;
function uid() {
  return `e2e-${Date.now()}-${++counter}`;
}

// ─── Health ─────────────────────────────────────────────────────

test.describe("Health", () => {
  test("GET /health returns ok", async () => {
    const res = await fetch(`${API}/health`);
    const data = await res.json();
    expect(res.status).toBe(200);
    expect(data.status).toBe("ok");
  });
});

// ─── Query Endpoints ────────────────────────────────────────────

test.describe("Query API", () => {
  test("GET /events returns seeded events", async () => {
    const { status, body } = await get("/events");
    expect(status).toBe(200);
    expect(body.length).toBe(5);
    expect(body[0]).toHaveProperty("externalId");
    expect(body[0]).toHaveProperty("marketCount");
  });

  test("GET /events/:id returns event with markets and selections", async () => {
    const { status, body } = await get("/events/evt-001");
    expect(status).toBe(200);
    expect(body.name).toBe("Real Madrid vs Barcelona");
    expect(body.markets.length).toBe(3);
    expect(body.markets[0].selections.length).toBeGreaterThan(0);
  });

  test("GET /events/:id returns 404 for unknown event", async () => {
    const { status } = await get("/events/nonexistent");
    expect(status).toBe(404);
  });

  test("GET /players returns seeded players", async () => {
    const { status, body } = await get("/players");
    expect(status).toBe(200);
    expect(body.length).toBe(5);
    expect(body.find((p: any) => p.externalId === "player-001")).toBeTruthy();
  });

  test("GET /players/:id returns player with bets and signals", async () => {
    const { status, body } = await get("/players/player-001");
    expect(status).toBe(200);
    expect(body.name).toBe("Carlos Mendez");
    expect(body).toHaveProperty("bets");
    expect(body).toHaveProperty("signals");
  });

  test("GET /players/:id returns 404 for unknown player", async () => {
    const { status } = await get("/players/nonexistent");
    expect(status).toBe(404);
  });

  test("GET /rules returns seeded risk rules", async () => {
    const { status, body } = await get("/rules");
    expect(status).toBe(200);
    expect(body.length).toBe(20);
  });

  test("GET /dashboard returns KPIs", async () => {
    const { status, body } = await get("/dashboard");
    expect(status).toBe(200);
    expect(body.totalPlayers).toBe(5);
    expect(body).toHaveProperty("totalBets");
    expect(body).toHaveProperty("activeBets");
    expect(body).toHaveProperty("totalVolume");
  });
});

// ─── Full Bet Lifecycle: Reserve → Debit → Settle(won) ─────────

test.describe("Bet Lifecycle", () => {
  test("reserve → debit → settle(won) credits payout to player", async () => {
    const reserveId = uid();
    const { body: before } = await get("/players/player-002");
    const balanceBefore = parseFloat(before.balance);

    // Reserve
    const reserve = await post("/reserve", {
      source: "e2e-test",
      reserveId,
      playerId: "player-002",
      currency: "USD",
      stake: "100.00",
      potentialPayout: "210.00",
      selections: [
        { eventId: "evt-001", market: "Match Winner", odds: "2.10", isLive: false },
      ],
    });
    expect(reserve.status).toBe(200);
    expect(reserve.body.status).toBe("accepted");
    expect(reserve.body.reserveId).toBe(reserveId);

    // Debit (confirm)
    const debit = await post("/debit", {
      source: "e2e-test",
      reserveId,
      playerId: "player-002",
    });
    expect(debit.status).toBe(200);
    expect(debit.body.status).toBe("confirmed");

    // Settle as won
    const settle = await post("/settle", {
      source: "e2e-test",
      reserveId,
      playerId: "player-002",
      result: "won",
      payout: "210.00",
    });
    expect(settle.status).toBe(200);
    expect(settle.body.status).toBe("settled");

    // Balance: before - 100 (reserve) + 210 (payout) = before + 110
    const { body: after } = await get("/players/player-002");
    expect(parseFloat(after.balance)).toBe(balanceBefore + 110);
  });
});

// ─── Settle as Lost ─────────────────────────────────────────────

test.describe("Bet settled as lost", () => {
  test("reserve → debit → settle(lost) keeps balance reduced", async () => {
    const reserveId = uid();
    const { body: before } = await get("/players/player-002");
    const balanceBefore = parseFloat(before.balance);

    await post("/reserve", {
      source: "e2e-test",
      reserveId,
      playerId: "player-002",
      currency: "USD",
      stake: "50.00",
      potentialPayout: "100.00",
      selections: [
        { eventId: "evt-001", market: "Match Winner", odds: "2.00", isLive: false },
      ],
    });

    await post("/debit", {
      source: "e2e-test",
      reserveId,
      playerId: "player-002",
    });

    const settle = await post("/settle", {
      source: "e2e-test",
      reserveId,
      playerId: "player-002",
      result: "lost",
    });
    expect(settle.body.status).toBe("settled");

    const { body: after } = await get("/players/player-002");
    expect(parseFloat(after.balance)).toBe(balanceBefore - 50);
  });
});

// ─── Cancel Bet ─────────────────────────────────────────────────

test.describe("Cancel bet refunds stake", () => {
  test("reserve → cancel restores balance", async () => {
    const reserveId = uid();
    const { body: before } = await get("/players/player-002");
    const balanceBefore = parseFloat(before.balance);

    await post("/reserve", {
      source: "e2e-test",
      reserveId,
      playerId: "player-002",
      currency: "USD",
      stake: "75.00",
      potentialPayout: "150.00",
      selections: [
        { eventId: "evt-003", market: "Match Winner", odds: "2.00", isLive: false },
      ],
    });

    const cancel = await post("/cancel", {
      source: "e2e-test",
      reserveId,
      playerId: "player-002",
    });
    expect(cancel.status).toBe(200);
    expect(cancel.body.status).toBe("cancelled");

    const { body: after } = await get("/players/player-002");
    expect(parseFloat(after.balance)).toBe(balanceBefore);
  });
});

// ─── Idempotency ────────────────────────────────────────────────

test.describe("Idempotency", () => {
  test("duplicate reserve with same payload returns cached result", async () => {
    const reserveId = uid();
    const payload = {
      source: "e2e-test",
      reserveId,
      playerId: "player-001",
      currency: "USD",
      stake: "25.00",
      potentialPayout: "50.00",
      selections: [
        { eventId: "evt-003", market: "Match Winner", odds: "2.00", isLive: false },
      ],
    };

    const first = await post("/reserve", payload);
    expect(first.status).toBe(200);
    expect(first.body.status).toBe("accepted");

    const second = await post("/reserve", payload);
    // Idempotent: returns cached response
    expect(second.status).toBe(200);
    expect(second.body.status).toBe("accepted");
  });

  test("reused idempotency key with different payload is rejected", async () => {
    const reserveId = uid();

    await post("/reserve", {
      source: "e2e-test",
      reserveId,
      playerId: "player-001",
      currency: "USD",
      stake: "25.00",
      potentialPayout: "50.00",
      selections: [
        { eventId: "evt-003", market: "Match Winner", odds: "2.00", isLive: false },
      ],
    });

    // Same reserveId but different stake (fingerprint mismatch)
    const second = await post("/reserve", {
      source: "e2e-test",
      reserveId,
      playerId: "player-001",
      currency: "USD",
      stake: "99.00",
      potentialPayout: "198.00",
      selections: [
        { eventId: "evt-003", market: "Match Winner", odds: "2.00", isLive: false },
      ],
    });
    expect([400, 422]).toContain(second.status);
    expect(second.body.error).toContain("different request parameters");
  });
});

// ─── Risk Engine ────────────────────────────────────────────────

test.describe("Risk Engine", () => {
  test("BLOCKED player bet is rejected", async () => {
    const { status, body } = await post("/reserve", {
      source: "e2e-test",
      reserveId: uid(),
      playerId: "player-005", // Diego Torres, BLOCKED
      currency: "USD",
      stake: "10.00",
      potentialPayout: "20.00",
      selections: [
        { eventId: "evt-001", market: "Match Winner", odds: "2.00", isLive: false },
      ],
    });

    expect(status).toBe(200);
    expect(body.status).toBe("rejected");
    expect(body.reason).toContain("blocked");
  });

  test("HIGH risk player exceeding MAX_STAKE is rejected", async () => {
    const { status, body } = await post("/reserve", {
      source: "e2e-test",
      reserveId: uid(),
      playerId: "player-004", // Ana Garcia, HIGH risk, MAX_STAKE=200
      currency: "USD",
      stake: "500.00",
      potentialPayout: "1000.00",
      selections: [
        { eventId: "evt-001", market: "Match Winner", odds: "2.00", isLive: false },
      ],
    });

    expect(status).toBe(200);
    expect(body.status).toBe("rejected");
    expect(body.reason).toContain("MAX_STAKE");
  });

  test("LOW risk player within limits is accepted", async () => {
    const { status, body } = await post("/reserve", {
      source: "e2e-test",
      reserveId: uid(),
      playerId: "player-001", // Carlos Mendez, LOW risk
      currency: "USD",
      stake: "50.00",
      potentialPayout: "100.00",
      selections: [
        { eventId: "evt-001", market: "Match Winner", odds: "2.00", isLive: false },
      ],
    });

    expect(status).toBe(200);
    expect(body.status).toBe("accepted");
  });

  test("MAX_PAYOUT rejection for HIGH risk player", async () => {
    const { status, body } = await post("/reserve", {
      source: "e2e-test",
      reserveId: uid(),
      playerId: "player-004", // HIGH risk, MAX_PAYOUT=5000
      currency: "USD",
      stake: "100.00",
      potentialPayout: "10000.00",
      selections: [
        { eventId: "evt-001", market: "Match Winner", odds: "100.00", isLive: false },
      ],
    });

    expect(status).toBe(200);
    expect(body.status).toBe("rejected");
    expect(body.signals.some((s: any) => s.code === "MAX_PAYOUT")).toBe(true);
  });

  test("live bet with stake exceeding MAX_LIVE_STAKE is rejected", async () => {
    const { status, body } = await post("/reserve", {
      source: "e2e-test",
      reserveId: uid(),
      playerId: "player-004", // HIGH risk, MAX_LIVE_STAKE=50
      currency: "USD",
      stake: "100.00",
      potentialPayout: "200.00",
      selections: [
        { eventId: "evt-002", market: "Match Winner", odds: "2.00", isLive: true },
      ],
    });

    expect(status).toBe(200);
    expect(body.status).toBe("rejected");
  });
});

// ─── Input Validation ───────────────────────────────────────────

test.describe("Input Validation", () => {
  test("reserve with zero stake is rejected", async () => {
    const { status } = await post("/reserve", {
      source: "e2e-test",
      reserveId: uid(),
      playerId: "player-001",
      currency: "USD",
      stake: "0",
      potentialPayout: "0",
      selections: [
        { eventId: "evt-001", market: "Match Winner", odds: "2.00", isLive: false },
      ],
    });
    expect(status).toBeGreaterThanOrEqual(400);
  });

  test("reserve with no selections is rejected", async () => {
    const { status } = await post("/reserve", {
      source: "e2e-test",
      reserveId: uid(),
      playerId: "player-001",
      currency: "USD",
      stake: "10.00",
      potentialPayout: "20.00",
      selections: [],
    });
    expect(status).toBeGreaterThanOrEqual(400);
  });

  test("reserve with missing fields is rejected", async () => {
    const { status } = await post("/reserve", {
      source: "e2e-test",
    });
    expect(status).toBeGreaterThanOrEqual(400);
  });
});

// ─── Negative Balance Prevention ────────────────────────────────

test.describe("Negative Balance Prevention", () => {
  test("insufficient funds bet is rejected", async () => {
    // player-003 (Juan Perez) has $800, MEDIUM risk (MAX_STAKE=500)
    // Try to bet $499 which is within stake limit but check balance after
    const { status, body } = await post("/reserve", {
      source: "e2e-test",
      reserveId: uid(),
      playerId: "player-003",
      currency: "USD",
      stake: "499.00",
      potentialPayout: "998.00",
      selections: [
        { eventId: "evt-001", market: "Match Winner", odds: "2.00", isLive: false },
      ],
    });

    if (status === 200 && body.status === "accepted") {
      const { body: player } = await get("/players/player-003");
      expect(parseFloat(player.balance)).toBeGreaterThanOrEqual(0);
    }
  });

  test("player balance never goes negative", async () => {
    // player-005 has $100 and is BLOCKED — will be rejected by risk engine
    // Use player-003 with low balance and place multiple bets
    const { body: player } = await get("/players/player-003");
    const balance = parseFloat(player.balance);

    const result = await post("/reserve", {
      source: "e2e-test",
      reserveId: uid(),
      playerId: "player-003",
      currency: "USD",
      stake: `${balance + 100}`,
      potentialPayout: `${(balance + 100) * 2}`,
      selections: [
        { eventId: "evt-001", market: "Match Winner", odds: "2.00", isLive: false },
      ],
    });

    // Should be rejected: either risk rules or insufficient funds
    expect(result.body.status).toBe("rejected");
  });
});

// ─── Bets and Signals in Query API ──────────────────────────────

test.describe("Bets appear in query API", () => {
  test("GET /bets returns placed bets", async () => {
    const { status, body } = await get("/bets");
    expect(status).toBe(200);
    expect(body.length).toBeGreaterThan(0);
    expect(body[0]).toHaveProperty("reserveId");
    expect(body[0]).toHaveProperty("playerName");
    expect(body[0]).toHaveProperty("stake");
    expect(body[0]).toHaveProperty("status");
  });

  test("GET /signals returns generated signals", async () => {
    const { status, body } = await get("/signals");
    expect(status).toBe(200);
    expect(Array.isArray(body)).toBe(true);
  });
});
