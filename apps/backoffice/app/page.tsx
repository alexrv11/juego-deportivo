import { Users, Receipt, DollarSign, AlertTriangle } from "lucide-react";
import { Card } from "@gannar/ui";
import { Badge } from "@gannar/ui";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@gannar/ui";

const kpis = [
  { label: "Total Players", value: "5", icon: Users, change: "+2 this week", variant: "info" as const },
  { label: "Active Bets", value: "12", icon: Receipt, change: "+5 today", variant: "info" as const },
  { label: "Total Volume", value: "$45,230", icon: DollarSign, change: "+12.5%", variant: "success" as const },
  { label: "Risk Alerts", value: "3", icon: AlertTriangle, change: "2 critical", variant: "danger" as const },
];

const recentBets = [
  { id: "bet-001", player: "Carlos Mendez", event: "Real Madrid vs Barcelona", stake: 100, status: "reserved", time: "2 min ago" },
  { id: "bet-002", player: "Maria Lopez", event: "Man City vs Liverpool", stake: 250, status: "won", time: "15 min ago" },
  { id: "bet-003", player: "Juan Perez", event: "Bayern vs PSG", stake: 50, status: "reserved", time: "30 min ago" },
  { id: "bet-004", player: "Ana Garcia", event: "Boca vs River", stake: 500, status: "lost", time: "1h ago" },
  { id: "bet-005", player: "Diego Torres", event: "Inter Miami vs LA Galaxy", stake: 25, status: "cancelled", time: "2h ago" },
];

const alerts = [
  { player: "Ana Garcia", signal: "MAX_STAKE", severity: "critical" as const, time: "5 min ago", details: "Stake $500 exceeds HIGH limit $200" },
  { player: "Juan Perez", signal: "VELOCITY", severity: "warning" as const, time: "20 min ago", details: "8 bets in last hour (limit: 15)" },
  { player: "Diego Torres", signal: "TOTAL_EXPOSURE", severity: "critical" as const, time: "1h ago", details: "Player is BLOCKED" },
];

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

export default function DashboardPage() {
  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-[var(--text-primary)]">Dashboard</h1>
        <p className="text-sm text-[var(--text-muted)] mt-1">Risk management overview</p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Card key={kpi.label} className="flex items-start justify-between">
              <div className="space-y-2">
                <p className="text-sm text-[var(--text-muted)]">{kpi.label}</p>
                <p className="text-3xl font-bold text-[var(--text-primary)]">{kpi.value}</p>
                <Badge variant={kpi.variant}>{kpi.change}</Badge>
              </div>
              <div className="p-2.5 rounded-[var(--radius-md)] bg-[var(--background-primary)]">
                <Icon className="w-5 h-5 text-[var(--text-muted)]" />
              </div>
            </Card>
          );
        })}
      </div>

      {/* Two-column layout */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Recent Bets */}
        <Card className="p-0 overflow-hidden">
          <div className="px-4 py-3 border-b border-[var(--border-default)]">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">Recent Bets</h2>
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Player</TableHead>
                <TableHead>Event</TableHead>
                <TableHead>Stake</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Time</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recentBets.map((bet) => (
                <TableRow key={bet.id}>
                  <TableCell className="font-medium text-[var(--text-primary)]">
                    {bet.player}
                  </TableCell>
                  <TableCell>{bet.event}</TableCell>
                  <TableCell>${bet.stake.toLocaleString()}</TableCell>
                  <TableCell>
                    <Badge variant={statusVariant[bet.status]}>{bet.status}</Badge>
                  </TableCell>
                  <TableCell>{bet.time}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>

        {/* Risk Alerts */}
        <Card className="p-0 overflow-hidden">
          <div className="px-4 py-3 border-b border-[var(--border-default)]">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">Risk Alerts</h2>
          </div>
          <div className="divide-y divide-[var(--border-default)]">
            {alerts.map((alert, i) => (
              <div key={i} className="px-4 py-3 flex items-start gap-3 hover:bg-[var(--background-card-hover)] transition-colors">
                <div className="mt-0.5">
                  <AlertTriangle
                    className={`w-4 h-4 ${
                      alert.severity === "critical"
                        ? "text-[var(--status-danger)]"
                        : "text-[var(--status-warning)]"
                    }`}
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-[var(--text-primary)]">
                      {alert.player}
                    </span>
                    <Badge variant={severityVariant[alert.severity]}>
                      {alert.severity}
                    </Badge>
                  </div>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">
                    {alert.signal} — {alert.details}
                  </p>
                </div>
                <span className="text-xs text-[var(--text-muted)] whitespace-nowrap">
                  {alert.time}
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
