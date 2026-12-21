import http from "k6/http";
import { check, sleep } from "k6";
import { Counter, Trend } from "k6/metrics";

const BASE_URL = __ENV.GATEWAY_URL || "http://localhost:3001";

// Custom metrics
const betAccepted = new Counter("bets_accepted");
const betRejected = new Counter("bets_rejected");
const reserveLatency = new Trend("reserve_latency", true);
const debitLatency = new Trend("debit_latency", true);
const settleLatency = new Trend("settle_latency", true);

export const options = {
  scenarios: {
    // Ramp up to simulate realistic betting traffic
    normal_load: {
      executor: "ramping-vus",
      startVUs: 0,
      stages: [
        { duration: "10s", target: 10 },
        { duration: "30s", target: 10 },
        { duration: "10s", target: 50 },
        { duration: "30s", target: 50 },
        { duration: "10s", target: 0 },
      ],
    },
  },
  thresholds: {
    http_req_duration: ["p(95)<500", "p(99)<1000"],
    http_req_failed: ["rate<0.05"],
    reserve_latency: ["p(95)<300"],
  },
};

const PLAYERS = ["player-001", "player-002", "player-003"];
const EVENTS = ["evt-001", "evt-002", "evt-003", "evt-004", "evt-005"];
const HEADERS = { "Content-Type": "application/json" };

function randomPlayer() {
  return PLAYERS[Math.floor(Math.random() * PLAYERS.length)];
}

function randomEvent() {
  return EVENTS[Math.floor(Math.random() * EVENTS.length)];
}

export default function () {
  const playerId = randomPlayer();
  const reserveId = `k6-${__VU}-${__ITER}-${Date.now()}`;
  const stake = (Math.random() * 90 + 10).toFixed(2);
  const odds = (Math.random() * 3 + 1.5).toFixed(2);
  const payout = (parseFloat(stake) * parseFloat(odds)).toFixed(2);
  const isLive = Math.random() > 0.7;

  // 1. Reserve
  const reserveRes = http.post(
    `${BASE_URL}/api/reserve`,
    JSON.stringify({
      source: "k6-load-test",
      reserveId,
      playerId,
      currency: "USD",
      stake,
      potentialPayout: payout,
      selections: [
        {
          eventId: randomEvent(),
          market: "Match Winner",
          odds,
          isLive,
        },
      ],
    }),
    { headers: HEADERS, tags: { name: "reserve" } },
  );

  reserveLatency.add(reserveRes.timings.duration);

  const reserveOk = check(reserveRes, {
    "reserve status 200": (r) => r.status === 200,
  });

  if (!reserveOk) return;

  const body = JSON.parse(reserveRes.body);
  if (body.status === "accepted") {
    betAccepted.add(1);
  } else {
    betRejected.add(1);
    return; // rejected by risk engine
  }

  sleep(0.1);

  // 2. Debit
  const debitRes = http.post(
    `${BASE_URL}/api/debit`,
    JSON.stringify({
      source: "k6-load-test",
      reserveId,
      playerId,
    }),
    { headers: HEADERS, tags: { name: "debit" } },
  );

  debitLatency.add(debitRes.timings.duration);

  check(debitRes, {
    "debit status 200": (r) => r.status === 200,
    "debit confirmed": (r) => JSON.parse(r.body).status === "confirmed",
  });

  sleep(0.1);

  // 3. Settle (70% won, 30% lost)
  const result = Math.random() > 0.3 ? "won" : "lost";
  const settlePayload = {
    source: "k6-load-test",
    reserveId,
    playerId,
    result,
  };
  if (result === "won") {
    settlePayload.payout = payout;
  }

  const settleRes = http.post(
    `${BASE_URL}/api/settle`,
    JSON.stringify(settlePayload),
    { headers: HEADERS, tags: { name: "settle" } },
  );

  settleLatency.add(settleRes.timings.duration);

  check(settleRes, {
    "settle status 200": (r) => r.status === 200,
    "settle completed": (r) => JSON.parse(r.body).status === "settled",
  });

  sleep(0.5);
}

export function handleSummary(data) {
  const summary = {
    total_requests: data.metrics.http_reqs.values.count,
    avg_duration_ms: data.metrics.http_req_duration.values.avg.toFixed(1),
    p95_duration_ms: data.metrics.http_req_duration.values["p(95)"].toFixed(1),
    p99_duration_ms: data.metrics.http_req_duration.values["p(99)"].toFixed(1),
    error_rate: (data.metrics.http_req_failed.values.rate * 100).toFixed(2) + "%",
    bets_accepted: data.metrics.bets_accepted ? data.metrics.bets_accepted.values.count : 0,
    bets_rejected: data.metrics.bets_rejected ? data.metrics.bets_rejected.values.count : 0,
  };

  console.log("\n=== Load Test Summary ===");
  for (const [key, val] of Object.entries(summary)) {
    console.log(`  ${key}: ${val}`);
  }

  return {};
}
