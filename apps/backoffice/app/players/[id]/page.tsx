"use client";

import { use } from "react";
import Link from "next/link";
import { ArrowLeft, Wallet, AlertTriangle, Loader2 } from "lucide-react";
import { Card, Badge, RiskBadge } from "@cashbet/ui";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@cashbet/ui";
import { usePlayer } from "../../../hooks/use-players";

const statusVariant: Record<string, "info" | "success" | "danger" | "neutral" | "warning"> = {
  reserved: "info",
  debited: "info",
  won: "success",
  lost: "danger",
  cancelled: "neutral",
  cashed_out: "warning",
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

export default function PlayerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { data: player, isLoading, isError } = usePlayer(id);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-[var(--accent-primary)]" />
      </div>
    );
  }

  if (isError || !player) {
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

  const balance = parseFloat(player.balance);

  return (
    <div className="space-y-8">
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
          <p className="text-sm text-[var(--text-muted)] font-mono">{player.externalId}</p>
          <RiskBadge level={player.riskLevel} />
        </div>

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
            ${balance.toLocaleString("en-US", { minimumFractionDigits: 2 })}
          </p>
        </div>
      </Card>

      {/* Two-column: Bets and Signals */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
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
                  <TableHead>Reserve ID</TableHead>
                  <TableHead>Stake</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Time</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {player.bets.map((bet) => (
                  <TableRow key={bet.reserveId}>
                    <TableCell className="font-mono text-xs">{bet.reserveId}</TableCell>
                    <TableCell>${parseFloat(bet.stake).toFixed(2)}</TableCell>
                    <TableCell>
                      <Badge variant={statusVariant[bet.status] ?? "neutral"}>{bet.status}</Badge>
                    </TableCell>
                    <TableCell>{bet.createdAt ? timeAgo(bet.createdAt) : "-"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Card>

        <Card className="p-0 overflow-hidden">
          <div className="px-4 py-3 border-b border-[var(--border-default)]">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">Risk Signals</h2>
          </div>
          {player.signals.length === 0 ? (
            <div className="p-6 text-center text-sm text-[var(--text-muted)]">
              No risk signals recorded.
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
                        {signal.signalCode}
                      </span>
                      <Badge variant={severityVariant[signal.severity] ?? "info"}>
                        {signal.severity}
                      </Badge>
                    </div>
                    {signal.details && (
                      <p className="text-xs text-[var(--text-muted)] mt-0.5">
                        {JSON.stringify(signal.details)}
                      </p>
                    )}
                  </div>
                  <span className="text-xs text-[var(--text-muted)] whitespace-nowrap">
                    {signal.createdAt ? timeAgo(signal.createdAt) : "-"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
