"use client";

import { Shield, Loader2 } from "lucide-react";
import { Card, Badge, RiskBadge } from "@cashbet/ui";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@cashbet/ui";
import { useRules, type RiskRule } from "../../hooks/use-rules";

const codeDescriptions: Record<string, string> = {
  MAX_STAKE: "Maximum amount a player can wager on a single bet",
  MAX_PAYOUT: "Maximum potential payout allowed for a single bet",
  MAX_BETS_PER_MINUTE: "Maximum number of bets allowed per minute",
  MAX_TOTAL_EXPOSURE: "Maximum total open (unsettled) bet exposure",
  MAX_EXPOSURE_PER_EVENT: "Maximum exposure on a single event",
  MAX_LIVE_STAKE: "Maximum stake on live (in-play) bets",
  STAKE_ESCALATION: "Stake escalation multiplier trigger",
  WIN_RATE_ANOMALY: "Win rate percentage anomaly threshold",
};

const isMonetary = (code: string) =>
  !["MAX_BETS_PER_MINUTE", "STAKE_ESCALATION", "WIN_RATE_ANOMALY"].includes(code);

export default function RulesPage() {
  const { data: rules = [], isLoading } = useRules();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-[var(--accent-primary)]" />
      </div>
    );
  }

  const groupedRules = rules.reduce<Record<string, RiskRule[]>>((acc, rule) => {
    const group = acc[rule.code] ?? [];
    group.push(rule);
    acc[rule.code] = group;
    return acc;
  }, {});

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)] flex items-center gap-2">
            <Shield className="w-6 h-6 text-[var(--accent-primary)]" />
            Risk Rules
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            Configure risk thresholds per player level
          </p>
        </div>
        <span className="text-sm text-[var(--text-secondary)]">
          {rules.length} rules across {Object.keys(groupedRules).length} policies
        </span>
      </div>

      <div className="space-y-6">
        {Object.entries(groupedRules).map(([code, codeRules]) => (
          <Card key={code} className="p-0 overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--border-default)] flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">{code}</h2>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  {codeDescriptions[code] ?? codeRules[0]?.description ?? ""}
                </p>
              </div>
              <Badge variant="info">{codeRules.length} levels</Badge>
            </div>

            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Risk Level</TableHead>
                  <TableHead>Threshold Value</TableHead>
                  <TableHead>Active</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {codeRules.map((rule) => (
                  <TableRow key={rule.id}>
                    <TableCell className="font-medium text-[var(--text-primary)]">
                      {rule.name}
                    </TableCell>
                    <TableCell>
                      <RiskBadge level={rule.riskLevel} />
                    </TableCell>
                    <TableCell>
                      <span className="font-mono text-sm">
                        {isMonetary(code)
                          ? `$${parseFloat(rule.value).toLocaleString()}`
                          : parseFloat(rule.value).toLocaleString()}
                      </span>
                    </TableCell>
                    <TableCell>
                      <div
                        className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                          rule.isActive ? "text-[var(--status-success)]" : "text-[var(--text-muted)]"
                        }`}
                      >
                        <span
                          className={`w-2 h-2 rounded-full ${
                            rule.isActive ? "bg-[var(--status-success)]" : "bg-[var(--text-muted)]"
                          }`}
                        />
                        {rule.isActive ? "Active" : "Inactive"}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        ))}
      </div>
    </div>
  );
}
