import { Shield } from "lucide-react";
import { Card, Badge, RiskBadge } from "@gannar/ui";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@gannar/ui";
import type { RiskLevel } from "@gannar/types";

interface RiskRule {
  id: number;
  code: string;
  name: string;
  riskLevel: RiskLevel;
  value: number;
  active: boolean;
}

const rules: RiskRule[] = [
  // MAX_STAKE
  { id: 1, code: "MAX_STAKE", name: "Maximum Stake Amount", riskLevel: "LOW", value: 500, active: true },
  { id: 2, code: "MAX_STAKE", name: "Maximum Stake Amount", riskLevel: "MEDIUM", value: 200, active: true },
  { id: 3, code: "MAX_STAKE", name: "Maximum Stake Amount", riskLevel: "HIGH", value: 100, active: true },
  { id: 4, code: "MAX_STAKE", name: "Maximum Stake Amount", riskLevel: "BLOCKED", value: 0, active: true },
  // MAX_PAYOUT
  { id: 5, code: "MAX_PAYOUT", name: "Maximum Payout", riskLevel: "LOW", value: 10000, active: true },
  { id: 6, code: "MAX_PAYOUT", name: "Maximum Payout", riskLevel: "MEDIUM", value: 5000, active: true },
  { id: 7, code: "MAX_PAYOUT", name: "Maximum Payout", riskLevel: "HIGH", value: 2000, active: true },
  { id: 8, code: "MAX_PAYOUT", name: "Maximum Payout", riskLevel: "BLOCKED", value: 0, active: true },
  // VELOCITY
  { id: 9, code: "VELOCITY", name: "Bets per Hour", riskLevel: "LOW", value: 30, active: true },
  { id: 10, code: "VELOCITY", name: "Bets per Hour", riskLevel: "MEDIUM", value: 15, active: true },
  { id: 11, code: "VELOCITY", name: "Bets per Hour", riskLevel: "HIGH", value: 5, active: true },
  { id: 12, code: "VELOCITY", name: "Bets per Hour", riskLevel: "BLOCKED", value: 0, active: true },
  // TOTAL_EXPOSURE
  { id: 13, code: "TOTAL_EXPOSURE", name: "Total Open Exposure", riskLevel: "LOW", value: 50000, active: true },
  { id: 14, code: "TOTAL_EXPOSURE", name: "Total Open Exposure", riskLevel: "MEDIUM", value: 20000, active: true },
  { id: 15, code: "TOTAL_EXPOSURE", name: "Total Open Exposure", riskLevel: "HIGH", value: 5000, active: true },
  { id: 16, code: "TOTAL_EXPOSURE", name: "Total Open Exposure", riskLevel: "BLOCKED", value: 0, active: true },
  // EVENT_EXPOSURE
  { id: 17, code: "EVENT_EXPOSURE", name: "Single Event Exposure", riskLevel: "LOW", value: 5000, active: true },
  { id: 18, code: "EVENT_EXPOSURE", name: "Single Event Exposure", riskLevel: "MEDIUM", value: 2000, active: true },
  { id: 19, code: "EVENT_EXPOSURE", name: "Single Event Exposure", riskLevel: "HIGH", value: 500, active: true },
  { id: 20, code: "EVENT_EXPOSURE", name: "Single Event Exposure", riskLevel: "BLOCKED", value: 0, active: true },
];

// Group rules by code
const groupedRules = rules.reduce<Record<string, RiskRule[]>>((acc, rule) => {
  const group = acc[rule.code] ?? [];
  group.push(rule);
  acc[rule.code] = group;
  return acc;
}, {});

const codeDescriptions: Record<string, string> = {
  MAX_STAKE: "Maximum amount a player can wager on a single bet",
  MAX_PAYOUT: "Maximum potential payout allowed for a single bet",
  VELOCITY: "Maximum number of bets allowed per hour",
  TOTAL_EXPOSURE: "Maximum total open (unsettled) bet exposure",
  EVENT_EXPOSURE: "Maximum exposure on a single event",
};

export default function RulesPage() {
  return (
    <div className="space-y-8">
      {/* Header */}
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

      {/* Grouped Rules */}
      <div className="space-y-6">
        {Object.entries(groupedRules).map(([code, codeRules]) => (
          <Card key={code} className="p-0 overflow-hidden">
            {/* Group Header */}
            <div className="px-4 py-3 border-b border-[var(--border-default)] flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">{code}</h2>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  {codeDescriptions[code]}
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
                        {code === "VELOCITY"
                          ? `${rule.value.toLocaleString()} / hr`
                          : `$${rule.value.toLocaleString()}`}
                      </span>
                    </TableCell>
                    <TableCell>
                      <div
                        className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                          rule.active ? "text-[var(--status-success)]" : "text-[var(--text-muted)]"
                        }`}
                      >
                        <span
                          className={`w-2 h-2 rounded-full ${
                            rule.active ? "bg-[var(--status-success)]" : "bg-[var(--text-muted)]"
                          }`}
                        />
                        {rule.active ? "Active" : "Inactive"}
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
