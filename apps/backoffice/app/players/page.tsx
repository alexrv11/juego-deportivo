import Link from "next/link";
import { Users } from "lucide-react";
import { Card, RiskBadge, Button } from "@gannar/ui";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@gannar/ui";
import type { RiskLevel } from "@gannar/types";

const players = [
  { id: "player-001", name: "Carlos Mendez", balance: 5000, riskLevel: "LOW" as RiskLevel, riskScore: 0 },
  { id: "player-002", name: "Maria Lopez", balance: 12000, riskLevel: "LOW" as RiskLevel, riskScore: 5 },
  { id: "player-003", name: "Juan Perez", balance: 800, riskLevel: "MEDIUM" as RiskLevel, riskScore: 25 },
  { id: "player-004", name: "Ana Garcia", balance: 25000, riskLevel: "HIGH" as RiskLevel, riskScore: 55 },
  { id: "player-005", name: "Diego Torres", balance: 100, riskLevel: "BLOCKED" as RiskLevel, riskScore: 90 },
];

export default function PlayersPage() {
  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)] flex items-center gap-2">
            <Users className="w-6 h-6 text-[var(--accent-primary)]" />
            Players
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            Manage players and monitor risk levels
          </p>
        </div>
        <span className="text-sm text-[var(--text-secondary)]">
          {players.length} players
        </span>
      </div>

      {/* Table */}
      <Card className="p-0 overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>External ID</TableHead>
              <TableHead>Balance</TableHead>
              <TableHead>Risk Level</TableHead>
              <TableHead>Risk Score</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {players.map((player) => (
              <TableRow key={player.id}>
                <TableCell>
                  <Link
                    href={`/players/${player.id}`}
                    className="font-medium text-[var(--text-primary)] hover:text-[var(--accent-primary)] transition-colors"
                  >
                    {player.name}
                  </Link>
                </TableCell>
                <TableCell className="font-mono text-xs">{player.id}</TableCell>
                <TableCell>${player.balance.toLocaleString()}</TableCell>
                <TableCell>
                  <RiskBadge level={player.riskLevel} />
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <div className="w-16 h-1.5 bg-[var(--background-primary)] rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${player.riskScore}%`,
                          backgroundColor:
                            player.riskScore >= 70
                              ? "var(--status-danger)"
                              : player.riskScore >= 30
                                ? "var(--status-warning)"
                                : "var(--status-success)",
                        }}
                      />
                    </div>
                    <span className="text-xs text-[var(--text-muted)]">{player.riskScore}</span>
                  </div>
                </TableCell>
                <TableCell>
                  <Link href={`/players/${player.id}`}>
                    <Button variant="ghost" size="sm">
                      View
                    </Button>
                  </Link>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
