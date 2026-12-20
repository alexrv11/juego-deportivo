import { AlertTriangle } from "lucide-react";
import { Card, Badge } from "@gannar/ui";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@gannar/ui";

const signals = [
  { time: "2024-12-20 14:55", player: "Ana Garcia", betId: "bet-004", signal: "MAX_STAKE", severity: "critical" as const, details: "Stake $500 exceeds HIGH limit $200" },
  { time: "2024-12-20 14:40", player: "Juan Perez", betId: "bet-003", signal: "VELOCITY", severity: "warning" as const, details: "8 bets in last hour (limit: 15)" },
  { time: "2024-12-20 13:30", player: "Diego Torres", betId: "bet-005", signal: "TOTAL_EXPOSURE", severity: "critical" as const, details: "Player is BLOCKED — all bets rejected" },
  { time: "2024-12-20 12:15", player: "Ana Garcia", betId: "bet-013", signal: "MAX_PAYOUT", severity: "warning" as const, details: "Potential payout $900 approaching HIGH limit $2,000" },
  { time: "2024-12-20 11:00", player: "Maria Lopez", betId: "bet-011", signal: "EVENT_EXPOSURE", severity: "info" as const, details: "Event exposure $350 within LOW limit $5,000" },
  { time: "2024-12-19 22:30", player: "Juan Perez", betId: "bet-012", signal: "VELOCITY", severity: "warning" as const, details: "12 bets in last hour (limit: 15)" },
  { time: "2024-12-19 20:00", player: "Ana Garcia", betId: "bet-009", signal: "MAX_STAKE", severity: "critical" as const, details: "Stake $300 exceeds HIGH limit $200" },
  { time: "2024-12-19 18:00", player: "Diego Torres", betId: "bet-014", signal: "TOTAL_EXPOSURE", severity: "critical" as const, details: "Total exposure $4,800 exceeds BLOCKED limit $0" },
  { time: "2024-12-19 15:00", player: "Carlos Mendez", betId: "bet-010", signal: "VELOCITY", severity: "info" as const, details: "5 bets in last hour (limit: 30)" },
  { time: "2024-12-19 10:00", player: "Maria Lopez", betId: "bet-015", signal: "MAX_PAYOUT", severity: "info" as const, details: "Potential payout $375 within LOW limit $10,000" },
];

const severityVariant: Record<string, "info" | "warning" | "danger"> = {
  info: "info",
  warning: "warning",
  critical: "danger",
};

const severityOrder: Record<string, number> = {
  critical: 0,
  warning: 1,
  info: 2,
};

export default function SignalsPage() {
  const criticalCount = signals.filter((s) => s.severity === "critical").length;
  const warningCount = signals.filter((s) => s.severity === "warning").length;
  const infoCount = signals.filter((s) => s.severity === "info").length;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)] flex items-center gap-2">
            <AlertTriangle className="w-6 h-6 text-[var(--accent-primary)]" />
            Risk Signals
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            Risk engine evaluation log
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Badge variant="danger">{criticalCount} critical</Badge>
          <Badge variant="warning">{warningCount} warning</Badge>
          <Badge variant="info">{infoCount} info</Badge>
        </div>
      </div>

      {/* Table */}
      <Card className="p-0 overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Time</TableHead>
              <TableHead>Player</TableHead>
              <TableHead>Bet ID</TableHead>
              <TableHead>Signal Code</TableHead>
              <TableHead>Severity</TableHead>
              <TableHead>Details</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {signals.map((signal, i) => (
              <TableRow key={i}>
                <TableCell className="whitespace-nowrap font-mono text-xs">
                  {signal.time}
                </TableCell>
                <TableCell className="font-medium text-[var(--text-primary)]">
                  {signal.player}
                </TableCell>
                <TableCell className="font-mono text-xs">{signal.betId}</TableCell>
                <TableCell>
                  <span className="font-mono text-xs text-[var(--text-primary)]">
                    {signal.signal}
                  </span>
                </TableCell>
                <TableCell>
                  <Badge variant={severityVariant[signal.severity]}>
                    {signal.severity}
                  </Badge>
                </TableCell>
                <TableCell className="max-w-xs truncate">{signal.details}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
