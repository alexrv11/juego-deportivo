"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { Button, Card } from "@cashbet/ui";
import {
  Play,
  Square,
  Settings,
  Activity,
  Zap,
  Clock,
  CheckCircle,
  XCircle,
  Terminal,
} from "lucide-react";

/* -------------------------------------------------------------------------- */
/*  Types                                                                     */
/* -------------------------------------------------------------------------- */

type OperationType = "full-flow" | "reserve-only" | "reserve-debit" | "reserve-cashout" | "custom";
type SimulationStatus = "idle" | "running" | "completed" | "error";

interface LogEntry {
  id: string;
  timestamp: string;
  type: "reserve" | "debit" | "settle" | "cancel" | "cashout";
  playerId: string;
  reserveId: string;
  success: boolean;
  elapsed: number;
  response: Record<string, unknown>;
}

interface ResultsSummary {
  total: number;
  successful: number;
  failed: number;
  avgResponseTime: number;
  byType: Record<string, { total: number; successful: number; failed: number }>;
}

/* -------------------------------------------------------------------------- */
/*  Helpers                                                                   */
/* -------------------------------------------------------------------------- */

const PLAYERS = [
  { id: "player-001", name: "Carlos Mendez" },
  { id: "player-002", name: "Maria Lopez" },
  { id: "player-003", name: "Juan Perez" },
  { id: "player-004", name: "Ana Garcia" },
  { id: "player-005", name: "Diego Torres" },
];

const EVENTS = [
  { id: "evt-001", name: "Real Madrid vs Barcelona" },
  { id: "evt-002", name: "Man City vs Liverpool" },
  { id: "evt-003", name: "Bayern Munich vs PSG" },
  { id: "evt-004", name: "Boca Juniors vs River Plate" },
  { id: "evt-005", name: "Inter Miami vs LA Galaxy" },
];

const OP_TYPES: { value: OperationType; label: string }[] = [
  { value: "full-flow", label: "Full Flow" },
  { value: "reserve-only", label: "Reserve Only" },
  { value: "reserve-debit", label: "Reserve + Debit" },
  { value: "reserve-cashout", label: "Reserve + Cash Out" },
  { value: "custom", label: "Custom" },
];

function formatTimestamp(iso: string): string {
  const d = new Date(iso);
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  const ss = String(d.getSeconds()).padStart(2, "0");
  const ms = String(d.getMilliseconds()).padStart(3, "0");
  return `${hh}:${mm}:${ss}.${ms}`;
}

function getStepsForOp(opType: OperationType): LogEntry["type"][] {
  switch (opType) {
    case "full-flow":
      return ["reserve", "debit", "settle"];
    case "reserve-only":
      return ["reserve"];
    case "reserve-debit":
      return ["reserve", "debit"];
    case "reserve-cashout":
      return ["reserve", "cashout"];
    case "custom":
      return ["reserve", "debit", "cancel"];
  }
}

/* -------------------------------------------------------------------------- */
/*  Real gateway calls                                                        */
/* -------------------------------------------------------------------------- */

async function callGateway(
  gatewayUrl: string,
  source: string,
  step: LogEntry["type"],
  playerId: string,
  reserveId: string,
  selectedEvent: string,
  overrides?: { stake?: string; odds?: string },
): Promise<LogEntry> {
  const startTime = Date.now();
  const eventId = selectedEvent === "random"
    ? EVENTS[Math.floor(Math.random() * EVENTS.length)]!.id
    : selectedEvent;
  const stake = overrides?.stake || (10 + Math.random() * 200).toFixed(2);
  const odds = overrides?.odds || (1.5 + Math.random() * 3).toFixed(2);
  const potentialPayout = (parseFloat(stake) * parseFloat(odds)).toFixed(2);

  let path: string;
  let body: Record<string, unknown>;

  switch (step) {
    case "reserve":
      path = "/api/reserve";
      body = {
        source,
        reserveId,
        playerId,
        currency: "USD",
        stake,
        potentialPayout,
        selections: [
          {
            eventId,
            market: "Match Winner",
            odds,
            isLive: false,
          },
        ],
      };
      break;
    case "debit":
      path = "/api/debit";
      body = { source, reserveId, playerId };
      break;
    case "settle":
      path = "/api/settle";
      body = {
        source,
        reserveId,
        playerId,
        result: Math.random() > 0.5 ? "won" : "lost",
        payout: potentialPayout,
      };
      break;
    case "cancel":
      path = "/api/cancel";
      body = { source, reserveId, playerId };
      break;
    case "cashout":
      path = "/api/cashout";
      body = { source, reserveId, playerId };
      break;
  }

  try {
    const res = await fetch(`${gatewayUrl}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    const data = await res.json().catch(() => ({}));
    const elapsed = Date.now() - startTime;

    return {
      id: `${reserveId}-${step}`,
      timestamp: new Date().toISOString(),
      type: step,
      playerId,
      reserveId,
      success: res.ok,
      elapsed,
      response: res.ok ? data : { error: data.error ?? `HTTP ${res.status}` },
    };
  } catch (err) {
    const elapsed = Date.now() - startTime;
    return {
      id: `${reserveId}-${step}`,
      timestamp: new Date().toISOString(),
      type: step,
      playerId,
      reserveId,
      success: false,
      elapsed,
      response: { error: err instanceof Error ? err.message : "Network error" },
    };
  }
}

/* -------------------------------------------------------------------------- */
/*  Component                                                                 */
/* -------------------------------------------------------------------------- */

export default function SimulatorPage() {
  /* ---- Configuration state ---- */
  const [gatewayUrl, setGatewayUrl] = useState("http://localhost:3001");
  const [sourceName, setSourceName] = useState("simulator");
  const [selectedPlayer, setSelectedPlayer] = useState(PLAYERS[0]!.id);
  const [selectedEvent, setSelectedEvent] = useState("random");
  const [opType, setOpType] = useState<OperationType>("full-flow");
  const [numOps, setNumOps] = useState(1);
  const [delayMs, setDelayMs] = useState(500);

  /* ---- Advanced payload state ---- */
  const [customStake, setCustomStake] = useState("");
  const [customOdds, setCustomOdds] = useState("");
  const [customReserveId, setCustomReserveId] = useState("");
  const [lastReserveId, setLastReserveId] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);

  /* ---- Runtime state ---- */
  const [status, setStatus] = useState<SimulationStatus>("idle");
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [results, setResults] = useState<ResultsSummary | null>(null);
  const [progress, setProgress] = useState(0);

  const abortRef = useRef(false);
  const logContainerRef = useRef<HTMLDivElement>(null);

  /* ---- Auto-scroll logs ---- */
  useEffect(() => {
    const el = logContainerRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [logs]);

  /* ---- Run simulation ---- */
  const runSimulation = useCallback(async () => {
    abortRef.current = false;
    setStatus("running");
    setLogs([]);
    setResults(null);
    setProgress(0);

    const allLogs: LogEntry[] = [];
    const steps = getStepsForOp(opType);
    const totalSteps = numOps * steps.length;
    let completedSteps = 0;

    try {
      const overrides: { stake?: string; odds?: string } = {};
      if (customStake) overrides.stake = customStake;
      if (customOdds) overrides.odds = customOdds;

      for (let i = 0; i < numOps; i++) {
        if (abortRef.current) break;

        const reserveId = customReserveId || `sim-${Date.now()}-${i}`;
        setLastReserveId(reserveId);

        for (const step of steps) {
          if (abortRef.current) break;

          const entry = await callGateway(
            gatewayUrl,
            sourceName,
            step,
            selectedPlayer,
            reserveId,
            selectedEvent,
            Object.keys(overrides).length > 0 ? overrides : undefined,
          );
          allLogs.push(entry);
          setLogs((prev) => [...prev, entry]);
          completedSteps++;
          setProgress(Math.round((completedSteps / totalSteps) * 100));

          // If a step fails, skip remaining steps in this operation
          if (!entry.success) break;
        }

        // Delay between operations
        if (i < numOps - 1 && !abortRef.current) {
          await new Promise((r) => setTimeout(r, delayMs));
        }
      }

      // Build summary
      const successful = allLogs.filter((l) => l.success).length;
      const failed = allLogs.filter((l) => !l.success).length;
      const avgResponseTime =
        allLogs.length > 0
          ? Math.round(allLogs.reduce((s, l) => s + l.elapsed, 0) / allLogs.length)
          : 0;

      const byType: ResultsSummary["byType"] = {};
      for (const log of allLogs) {
        if (!byType[log.type]) {
          byType[log.type] = { total: 0, successful: 0, failed: 0 };
        }
        byType[log.type]!.total++;
        if (log.success) byType[log.type]!.successful++;
        else byType[log.type]!.failed++;
      }

      setResults({ total: allLogs.length, successful, failed, avgResponseTime, byType });
      setStatus(abortRef.current ? "idle" : "completed");
    } catch {
      setStatus("error");
    }
  }, [gatewayUrl, sourceName, opType, numOps, selectedPlayer, selectedEvent, delayMs, customStake, customOdds, customReserveId]);

  const stopSimulation = useCallback(() => {
    abortRef.current = true;
    setStatus("idle");
  }, []);

  const clearLogs = useCallback(() => {
    setLogs([]);
    setResults(null);
    setProgress(0);
    setStatus("idle");
  }, []);

  const isRunning = status === "running";

  /* ---- Render ---- */
  return (
    <div className="space-y-6">
      {/* ================================================================== */}
      {/*  Section 1: Configuration                                          */}
      {/* ================================================================== */}
      <Card className="p-6">
        <div className="flex items-center gap-2 mb-5">
          <Settings className="h-5 w-5 text-[var(--accent-primary)]" />
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Configuration
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {/* Gateway URL */}
          <label className="block">
            <span className="text-sm font-medium text-[var(--text-secondary)] mb-1.5 block">
              Gateway URL
            </span>
            <input
              type="text"
              value={gatewayUrl}
              onChange={(e) => setGatewayUrl(e.target.value)}
              disabled={isRunning}
              className="w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--background-input)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)] focus:border-transparent disabled:opacity-50"
            />
          </label>

          {/* Source name */}
          <label className="block">
            <span className="text-sm font-medium text-[var(--text-secondary)] mb-1.5 block">
              Source Name
            </span>
            <input
              type="text"
              value={sourceName}
              onChange={(e) => setSourceName(e.target.value)}
              disabled={isRunning}
              className="w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--background-input)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)] focus:border-transparent disabled:opacity-50"
            />
          </label>

          {/* Player selector */}
          <label className="block">
            <span className="text-sm font-medium text-[var(--text-secondary)] mb-1.5 block">
              Player
            </span>
            <select
              value={selectedPlayer}
              onChange={(e) => setSelectedPlayer(e.target.value)}
              disabled={isRunning}
              className="w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--background-input)] px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)] focus:border-transparent disabled:opacity-50"
            >
              {PLAYERS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.id})
                </option>
              ))}
            </select>
          </label>

          {/* Event selector */}
          <label className="block">
            <span className="text-sm font-medium text-[var(--text-secondary)] mb-1.5 block">
              Event
            </span>
            <select
              value={selectedEvent}
              onChange={(e) => setSelectedEvent(e.target.value)}
              disabled={isRunning}
              className="w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--background-input)] px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)] focus:border-transparent disabled:opacity-50"
            >
              <option value="random">Random</option>
              {EVENTS.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name} ({e.id})
                </option>
              ))}
            </select>
          </label>

          {/* Operation type */}
          <div className="block">
            <span className="text-sm font-medium text-[var(--text-secondary)] mb-1.5 block">
              Operation Type
            </span>
            <div className="flex flex-wrap gap-3">
              {OP_TYPES.map((ot) => (
                <label
                  key={ot.value}
                  className={`flex items-center gap-1.5 cursor-pointer text-sm ${
                    isRunning ? "opacity-50 pointer-events-none" : ""
                  }`}
                >
                  <input
                    type="radio"
                    name="opType"
                    value={ot.value}
                    checked={opType === ot.value}
                    onChange={() => setOpType(ot.value)}
                    disabled={isRunning}
                    className="accent-[var(--accent-primary)]"
                  />
                  <span className="text-[var(--text-primary)]">{ot.label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Number of operations */}
          <label className="block">
            <span className="text-sm font-medium text-[var(--text-secondary)] mb-1.5 block">
              Number of Operations
            </span>
            <input
              type="number"
              min={1}
              max={100}
              value={numOps}
              onChange={(e) =>
                setNumOps(Math.max(1, Math.min(100, Number(e.target.value) || 1)))
              }
              disabled={isRunning}
              className="w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--background-input)] px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)] focus:border-transparent disabled:opacity-50"
            />
          </label>

          {/* Delay between ops */}
          <label className="block">
            <span className="text-sm font-medium text-[var(--text-secondary)] mb-1.5 block">
              Delay Between Ops (ms)
            </span>
            <input
              type="number"
              min={0}
              max={5000}
              step={100}
              value={delayMs}
              onChange={(e) =>
                setDelayMs(Math.max(0, Math.min(5000, Number(e.target.value) || 0)))
              }
              disabled={isRunning}
              className="w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--background-input)] px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)] focus:border-transparent disabled:opacity-50"
            />
          </label>
        </div>

        {/* Advanced Options */}
        <div className="mt-5 border-t border-[var(--border-default)] pt-4">
          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            className="text-sm font-medium text-[var(--accent-primary)] hover:underline"
          >
            {showAdvanced ? "Hide" : "Show"} Advanced Options
          </button>

          {showAdvanced && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mt-4">
              {/* Custom Stake */}
              <label className="block">
                <span className="text-sm font-medium text-[var(--text-secondary)] mb-1.5 block">
                  Stake (USD)
                </span>
                <input
                  type="text"
                  value={customStake}
                  onChange={(e) => setCustomStake(e.target.value)}
                  disabled={isRunning}
                  placeholder="Random ($10–$200)"
                  className="w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--background-input)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)] focus:border-transparent disabled:opacity-50"
                />
              </label>

              {/* Custom Odds */}
              <label className="block">
                <span className="text-sm font-medium text-[var(--text-secondary)] mb-1.5 block">
                  Odds
                </span>
                <input
                  type="text"
                  value={customOdds}
                  onChange={(e) => setCustomOdds(e.target.value)}
                  disabled={isRunning}
                  placeholder="Random (1.50–4.50)"
                  className="w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--background-input)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)] focus:border-transparent disabled:opacity-50"
                />
              </label>

              {/* Custom Reserve ID */}
              <label className="block">
                <span className="text-sm font-medium text-[var(--text-secondary)] mb-1.5 block">
                  Reserve ID
                </span>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={customReserveId}
                    onChange={(e) => setCustomReserveId(e.target.value)}
                    disabled={isRunning}
                    placeholder="Auto-generated"
                    className="flex-1 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--background-input)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)] focus:border-transparent disabled:opacity-50"
                  />
                  {lastReserveId && (
                    <button
                      type="button"
                      onClick={() => setCustomReserveId(lastReserveId)}
                      disabled={isRunning}
                      title={`Replay: ${lastReserveId}`}
                      className="shrink-0 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--background-input)] px-3 py-2 text-xs font-medium text-[var(--accent-primary)] hover:bg-[var(--accent-primary)] hover:text-white transition-colors disabled:opacity-50"
                    >
                      Replay Last
                    </button>
                  )}
                </div>
                <span className="text-xs text-[var(--text-muted)] mt-1 block">
                  Set a fixed ID and run twice to test duplicate entry (idempotency)
                </span>
              </label>
            </div>
          )}
        </div>
      </Card>

      {/* ================================================================== */}
      {/*  Section 2: Controls                                               */}
      {/* ================================================================== */}
      <Card className="p-6">
        <div className="flex items-center gap-2 mb-5">
          <Zap className="h-5 w-5 text-[var(--accent-primary)]" />
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Controls
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          {!isRunning ? (
            <Button size="lg" onClick={runSimulation}>
              <Play className="h-4 w-4 mr-2" />
              Run Simulation
            </Button>
          ) : (
            <Button size="lg" variant="danger" onClick={stopSimulation}>
              <Square className="h-4 w-4 mr-2" />
              Stop
            </Button>
          )}

          <div className="flex items-center gap-2">
            <span
              className={`inline-block h-2.5 w-2.5 rounded-full ${
                status === "idle"
                  ? "bg-[var(--text-muted)]"
                  : status === "running"
                    ? "bg-[var(--status-warning)] animate-pulse"
                    : status === "completed"
                      ? "bg-[var(--status-success)]"
                      : "bg-[var(--status-danger)]"
              }`}
            />
            <span className="text-sm font-medium text-[var(--text-secondary)] capitalize">
              {status}
            </span>
          </div>

          {isRunning && (
            <div className="flex items-center gap-3 ml-auto">
              <div className="w-48 h-2 rounded-full bg-[var(--background-input)] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[var(--accent-primary)] transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <span className="text-sm text-[var(--text-muted)] tabular-nums">
                {progress}%
              </span>
            </div>
          )}
        </div>
      </Card>

      {/* ================================================================== */}
      {/*  Section 3: Activity Log                                           */}
      {/* ================================================================== */}
      <Card className="p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Terminal className="h-5 w-5 text-[var(--accent-primary)]" />
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Activity Log
            </h2>
            {logs.length > 0 && (
              <span className="text-xs text-[var(--text-muted)] ml-1">
                ({logs.length} entries)
              </span>
            )}
          </div>
          <Button variant="ghost" size="sm" onClick={clearLogs} disabled={isRunning}>
            Clear
          </Button>
        </div>

        <div
          ref={logContainerRef}
          className="bg-[#080e1a] border border-[var(--border-default)] rounded-[var(--radius-md)] p-4 max-h-80 overflow-y-auto font-mono text-xs leading-relaxed"
        >
          {logs.length === 0 ? (
            <p className="text-[var(--text-muted)]">
              No activity yet. Configure and run a simulation to see results.
            </p>
          ) : (
            logs.map((entry) => (
              <div key={entry.id} className="flex gap-2 py-0.5">
                <span className="text-[var(--text-muted)] shrink-0">
                  [{formatTimestamp(entry.timestamp)}]
                </span>
                <span className="text-[var(--accent-primary)] shrink-0 uppercase w-16">
                  {entry.type}
                </span>
                <span className="text-[var(--text-secondary)] shrink-0">
                  {entry.playerId}
                </span>
                <span className="text-[var(--text-muted)] shrink-0 truncate max-w-40">
                  {entry.reserveId}
                </span>
                {entry.success ? (
                  <span className="text-[var(--status-success)] flex items-center gap-1 shrink-0">
                    <CheckCircle className="h-3 w-3" />
                    OK
                  </span>
                ) : (
                  <span className="text-[var(--status-danger)] flex items-center gap-1 shrink-0">
                    <XCircle className="h-3 w-3" />
                    FAIL
                  </span>
                )}
                <span className="text-[var(--text-muted)] shrink-0 ml-auto tabular-nums">
                  {entry.elapsed}ms
                </span>
              </div>
            ))
          )}
        </div>
      </Card>

      {/* ================================================================== */}
      {/*  Section 4: Results Summary                                        */}
      {/* ================================================================== */}
      {results && (
        <div className="space-y-6">
          <Card className="p-6">
            <div className="flex items-center gap-2 mb-5">
              <Activity className="h-5 w-5 text-[var(--accent-primary)]" />
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Results Summary
              </h2>
            </div>

            {/* Stat cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
              <StatCard
                label="Total Ops"
                value={results.total}
                icon={<Zap className="h-4 w-4" />}
                color="var(--accent-primary)"
              />
              <StatCard
                label="Successful"
                value={results.successful}
                icon={<CheckCircle className="h-4 w-4" />}
                color="var(--status-success)"
              />
              <StatCard
                label="Failed"
                value={results.failed}
                icon={<XCircle className="h-4 w-4" />}
                color="var(--status-danger)"
              />
              <StatCard
                label="Avg Response"
                value={`${results.avgResponseTime}ms`}
                icon={<Clock className="h-4 w-4" />}
                color="var(--status-warning)"
              />
            </div>

            {/* Breakdown by type */}
            <h3 className="text-sm font-medium text-[var(--text-secondary)] mb-3">
              Breakdown by Operation Type
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {Object.entries(results.byType).map(([type, data]) => (
                <div
                  key={type}
                  className="bg-[var(--background-primary)] border border-[var(--border-default)] rounded-[var(--radius-md)] p-3"
                >
                  <p className="text-xs uppercase text-[var(--text-muted)] mb-2 font-medium tracking-wide">
                    {type}
                  </p>
                  <div className="flex items-baseline gap-2">
                    <span className="text-lg font-semibold text-[var(--text-primary)] tabular-nums">
                      {data.total}
                    </span>
                    <span className="text-xs text-[var(--status-success)] tabular-nums">
                      {data.successful} ok
                    </span>
                    {data.failed > 0 && (
                      <span className="text-xs text-[var(--status-danger)] tabular-nums">
                        {data.failed} fail
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  StatCard sub-component                                                    */
/* -------------------------------------------------------------------------- */

function StatCard({
  label,
  value,
  icon,
  color,
}: {
  label: string;
  value: string | number;
  icon: React.ReactNode;
  color: string;
}) {
  return (
    <div className="bg-[var(--background-primary)] border border-[var(--border-default)] rounded-[var(--radius-md)] p-4">
      <div className="flex items-center gap-2 mb-2">
        <span style={{ color }}>{icon}</span>
        <span className="text-xs font-medium text-[var(--text-muted)] uppercase tracking-wide">
          {label}
        </span>
      </div>
      <p
        className="text-2xl font-bold tabular-nums"
        style={{ color }}
      >
        {value}
      </p>
    </div>
  );
}
