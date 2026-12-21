"use client";

import { AlertTriangle, Loader2 } from "lucide-react";
import { Card, Badge } from "@cashbet/ui";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@cashbet/ui";
import { useSignals } from "../../hooks/use-signals";

const severityVariant: Record<string, "info" | "warning" | "danger"> = {
  info: "info",
  warning: "warning",
  critical: "danger",
};

export default function SignalsPage() {
  const { data: signals = [], isLoading } = useSignals();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-[var(--accent-primary)]" />
      </div>
    );
  }

  const criticalCount = signals.filter((s) => s.severity === "critical").length;
  const warningCount = signals.filter((s) => s.severity === "warning").length;
  const infoCount = signals.filter((s) => s.severity === "info").length;

  return (
    <div className="space-y-8">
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
            {signals.map((signal) => (
              <TableRow key={signal.id}>
                <TableCell className="whitespace-nowrap font-mono text-xs">
                  {signal.createdAt ? new Date(signal.createdAt).toLocaleString() : "-"}
                </TableCell>
                <TableCell className="font-medium text-[var(--text-primary)]">
                  {signal.playerName ?? "Unknown"}
                </TableCell>
                <TableCell className="font-mono text-xs">{signal.betReserveId ?? "-"}</TableCell>
                <TableCell>
                  <span className="font-mono text-xs text-[var(--text-primary)]">
                    {signal.signalCode}
                  </span>
                </TableCell>
                <TableCell>
                  <Badge variant={severityVariant[signal.severity] ?? "info"}>
                    {signal.severity}
                  </Badge>
                </TableCell>
                <TableCell className="max-w-xs truncate">
                  {signal.details ? JSON.stringify(signal.details) : "-"}
                </TableCell>
              </TableRow>
            ))}
            {signals.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-[var(--text-muted)] py-6">
                  No signals recorded yet
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
