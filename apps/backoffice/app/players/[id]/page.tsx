import Link from "next/link";
import { ArrowLeft, Wallet, AlertTriangle } from "lucide-react";
import { Card, Badge, RiskBadge, Button } from "@gannar/ui";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@gannar/ui";
import type { RiskLevel } from "@gannar/types";

const playersMap: Record<
  string,
  {
    id: string;
    name: string;
    balance: number;
    riskLevel: RiskLevel;
    riskScore: number;
    bets: { id: string; event: string; stake: number; status: string; time: string }[];
    signals: { signal: string; severity: "info" | "warning" | "critical"; time: string; details: string }[];
  }
> = {
  "player-001": {
    id: "player-001",
    name: "Carlos Mendez",
    balance: 5000,
    riskLevel: "LOW",
    riskScore: 0,
    bets: [
      { id: "bet-001", event: "Real Madrid vs Barcelona", stake: 100, status: "reserved", time: "2 min ago" },
      { id: "bet-010", event: "Atletico vs Sevilla", stake: 50, status: "won", time: "1d ago" },
    ],
    signals: [],
  },
  "player-002": {
    id: "player-002",
    name: "Maria Lopez",
    balance: 12000,
    riskLevel: "LOW",
    riskScore: 5,
    bets: [
      { id: "bet-002", event: "Man City vs Liverpool", stake: 250, status: "won", time: "15 min ago" },
      { id: "bet-011", event: "Chelsea vs Arsenal", stake: 100, status: "lost", time: "3h ago" },
    ],
    signals: [],
  },
  "player-003": {
    id: "player-003",
    name: "Juan Perez",
    balance: 800,
    riskLevel: "MEDIUM",
    riskScore: 25,
    bets: [
      { id: "bet-003", event: "Bayern vs PSG", stake: 50, status: "reserved", time: "30 min ago" },
      { id: "bet-012", event: "Dortmund vs Leipzig", stake: 75, status: "won", time: "5h ago" },
    ],
    signals: [
      { signal: "VELOCITY", severity: "warning", time: "20 min ago", details: "8 bets in last hour (limit: 15)" },
    ],
  },
  "player-004": {
    id: "player-004",
    name: "Ana Garcia",
    balance: 25000,
    riskLevel: "HIGH",
    riskScore: 55,
    bets: [
      { id: "bet-004", event: "Boca vs River", stake: 500, status: "lost", time: "1h ago" },
      { id: "bet-013", event: "Racing vs Independiente", stake: 300, status: "won", time: "6h ago" },
    ],
    signals: [
      { signal: "MAX_STAKE", severity: "critical", time: "5 min ago", details: "Stake $500 exceeds HIGH limit $200" },
      { signal: "MAX_PAYOUT", severity: "warning", time: "2h ago", details: "Potential payout $1,500 near limit" },
    ],
  },
  "player-005": {
    id: "player-005",
    name: "Diego Torres",
    balance: 100,
    riskLevel: "BLOCKED",
    riskScore: 90,
    bets: [
      { id: "bet-005", event: "Inter Miami vs LA Galaxy", stake: 25, status: "cancelled", time: "2h ago" },
    ],
    signals: [
      { signal: "TOTAL_EXPOSURE", severity: "critical", time: "1h ago", details: "Player is BLOCKED" },
      { signal: "MAX_STAKE", severity: "critical", time: "2h ago", details: "Multiple violations detected" },
    ],
  },
};

const statusVariant: Record<string, "info" | "success" | "danger" | "neutral"> = {
  reserved: "info",
  debited: "info",
  won: "success",
  lost: "danger",
  cancelled: "neutral",
};

const severityVariant: Record<string, "info" | "warning" | "danger"> = {
  info: "info",
  warning: "warning",
  critical: "danger",
};

export default async function PlayerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const player = playersMap[id];

  if (!player) {
    return (
      <div className="space-y-4">
        <Link href="/players" className="text-[var(--accent-primary)] hover:underline text-sm flex items-center gap-1">
          <ArrowLeft className="w-4 h-4" /> Back to Players
        </Link>
        <Card className="p-8 text-center">
          <p className="text-[var(--text-muted)]">Player not found.</p>
        </Card>
      </div>
    );
  }

  const scoreColor =
    player.riskScore >= 70
      ? "var(--status-danger)"
      : player.riskScore >= 30
        ? "var(--status-warning)"
        : "var(--status-success)";

  return (
    <div className="space-y-8">
      {/* Back link */}
      <Link
        href="/players"
        className="text-[var(--accent-primary)] hover:underline text-sm flex items-center gap-1"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Players
      </Link>

      {/* Player Header */}
      <div className="flex items-start justify-between">
        <div className="space-y-2">
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">{player.name}</h1>
          <p className="text-sm text-[var(--text-muted)] font-mono">{player.id}</p>
          <RiskBadge level={player.riskLevel} />
        </div>

        {/* Risk Score Meter */}
        <Card className="w-48 text-center">
          <p className="text-xs text-[var(--text-muted)] uppercase tracking-wide mb-2">Risk Score</p>
          <div className="relative w-20 h-20 mx-auto">
            <svg className="w-20 h-20 -rotate-90" viewBox="0 0 36 36">
              <path
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                fill="none"
                stroke="var(--background-primary)"
                strokeWidth="3"
              />
              <path
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                fill="none"
                stroke={scoreColor}
                strokeWidth="3"
                strokeDasharray={`${player.riskScore}, 100`}
                strokeLinecap="round"
              />
            </svg>
            <span
              className="absolute inset-0 flex items-center justify-center text-xl font-bold"
              style={{ color: scoreColor }}
            >
              {player.riskScore}
            </span>
          </div>
        </Card>
      </div>

      {/* Balance Card */}
      <Card className="flex items-center gap-3">
        <div className="p-2.5 rounded-[var(--radius-md)] bg-[var(--background-primary)]">
          <Wallet className="w-5 h-5 text-[var(--accent-primary)]" />
        </div>
        <div>
          <p className="text-xs text-[var(--text-muted)] uppercase tracking-wide">Balance</p>
          <p className="text-2xl font-bold text-[var(--text-primary)]">
            ${player.balance.toLocaleString()}
          </p>
        </div>
      </Card>

      {/* Two-column: Bets and Signals */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Recent Bets */}
        <Card className="p-0 overflow-hidden">
          <div className="px-4 py-3 border-b border-[var(--border-default)]">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">Recent Bets</h2>
          </div>
          {player.bets.length === 0 ? (
            <div className="p-6 text-center text-sm text-[var(--text-muted)]">No bets found.</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Event</TableHead>
                  <TableHead>Stake</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Time</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {player.bets.map((bet) => (
                  <TableRow key={bet.id}>
                    <TableCell className="font-medium text-[var(--text-primary)]">
                      {bet.event}
                    </TableCell>
                    <TableCell>${bet.stake.toLocaleString()}</TableCell>
                    <TableCell>
                      <Badge variant={statusVariant[bet.status]}>{bet.status}</Badge>
                    </TableCell>
                    <TableCell>{bet.time}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Card>

        {/* Risk Signals */}
        <Card className="p-0 overflow-hidden">
          <div className="px-4 py-3 border-b border-[var(--border-default)]">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">Risk Signals</h2>
          </div>
          {player.signals.length === 0 ? (
            <div className="p-6 text-center text-sm text-[var(--text-muted)]">
              No risk signals. Player is in good standing.
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-default)]">
              {player.signals.map((signal, i) => (
                <div key={i} className="px-4 py-3 flex items-start gap-3 hover:bg-[var(--background-card-hover)] transition-colors">
                  <AlertTriangle
                    className={`w-4 h-4 mt-0.5 ${
                      signal.severity === "critical"
                        ? "text-[var(--status-danger)]"
                        : "text-[var(--status-warning)]"
                    }`}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-[var(--text-primary)]">
                        {signal.signal}
                      </span>
                      <Badge variant={severityVariant[signal.severity]}>
                        {signal.severity}
                      </Badge>
                    </div>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5">{signal.details}</p>
                  </div>
                  <span className="text-xs text-[var(--text-muted)] whitespace-nowrap">{signal.time}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
