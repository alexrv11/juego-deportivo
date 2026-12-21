"use client";

import { Users, Receipt, DollarSign, AlertTriangle, Loader2 } from "lucide-react";
import { Card, Badge } from "@cashbet/ui";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@cashbet/ui";
import { useDashboard } from "../hooks/use-dashboard";
import { useBets } from "../hooks/use-bets";
import { useSignals } from "../hooks/use-signals";

const statusVariant: Record<string, "info" | "success" | "danger" | "neutral"> = {
  reserved: "info",
  debited: "info",
  won: "success",
  lost: "danger",
  cancelled: "neutral",
  rejected: "danger",
};

const severityVariant: Record<string, "info" | "warning" | "danger"> = {
  info: "info",
  warning: "warning",
  critical: "danger",
};

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export default function DashboardPage() {
  const { data: dashboard, isLoading: dashLoading } = useDashboard();
  const { data: allBets = [] } = useBets();
  const { data: allSignals = [] } = useSignals();

  const recentBets = allBets.slice(0, 5);
  const recentSignals = allSignals.slice(0, 5);

  if (dashLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-[var(--accent-primary)]" />
      </div>
    );
  }

  const kpis = [
    { label: "Total Players", value: String(dashboard?.totalPlayers ?? 0), icon: Users, change: `${dashboard?.activeBets ?? 0} active bets`, variant: "info" as const },
    { label: "Active Bets", value: String(dashboard?.activeBets ?? 0), icon: Receipt, change: `${dashboard?.totalBets ?? 0} total`, variant: "info" as const },
    { label: "Total Volume", value: `$${parseFloat(dashboard?.totalVolume ?? "0").toLocaleString("en-US", { minimumFractionDigits: 2 })}`, icon: DollarSign, change: "", variant: "success" as const },
    { label: "Risk Alerts", value: String(dashboard?.totalAlerts ?? 0), icon: AlertTriangle, change: `${dashboard?.criticalAlerts ?? 0} critical`, variant: "danger" as const },
  ];

  return (
    <div className="space-y-8">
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
                {kpi.change && <Badge variant={kpi.variant}>{kpi.change}</Badge>}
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
                <TableHead>Stake</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Time</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recentBets.map((bet) => (
                <TableRow key={bet.reserveId}>
                  <TableCell className="font-medium text-[var(--text-primary)]">
                    {bet.playerName ?? "Unknown"}
                  </TableCell>
                  <TableCell>${parseFloat(bet.stake).toLocaleString()}</TableCell>
                  <TableCell>
                    <Badge variant={statusVariant[bet.status] ?? "neutral"}>{bet.status}</Badge>
                  </TableCell>
                  <TableCell>{bet.createdAt ? timeAgo(bet.createdAt) : "-"}</TableCell>
                </TableRow>
              ))}
              {recentBets.length === 0 && (
                <TableRow>
                  <TableCell colSpan={4} className="text-center text-[var(--text-muted)] py-6">
                    No bets yet
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </Card>

        {/* Risk Alerts */}
        <Card className="p-0 overflow-hidden">
          <div className="px-4 py-3 border-b border-[var(--border-default)]">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">Risk Alerts</h2>
          </div>
          <div className="divide-y divide-[var(--border-default)]">
            {recentSignals.map((signal) => (
              <div key={signal.id} className="px-4 py-3 flex items-start gap-3 hover:bg-[var(--background-card-hover)] transition-colors">
                <div className="mt-0.5">
                  <AlertTriangle
                    className={`w-4 h-4 ${
                      signal.severity === "critical"
                        ? "text-[var(--status-danger)]"
                        : "text-[var(--status-warning)]"
                    }`}
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-[var(--text-primary)]">
                      {signal.playerName ?? "Unknown"}
                    </span>
                    <Badge variant={severityVariant[signal.severity] ?? "info"}>
                      {signal.severity}
                    </Badge>
                  </div>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">
                    {signal.signalCode}
                    {signal.details ? ` — ${JSON.stringify(signal.details)}` : ""}
                  </p>
                </div>
                <span className="text-xs text-[var(--text-muted)] whitespace-nowrap">
                  {signal.createdAt ? timeAgo(signal.createdAt) : "-"}
                </span>
              </div>
            ))}
            {recentSignals.length === 0 && (
              <div className="px-4 py-6 text-center text-[var(--text-muted)]">
                No alerts yet
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
