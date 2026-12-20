import { Receipt } from "lucide-react";
import { Card, Badge } from "@gannar/ui";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@gannar/ui";

const bets = [
  { reserveId: "res-001", player: "Carlos Mendez", event: "Real Madrid vs Barcelona", stake: 100, potentialPayout: 250, status: "reserved", created: "2024-12-20 14:32" },
  { reserveId: "res-002", player: "Maria Lopez", event: "Man City vs Liverpool", stake: 250, potentialPayout: 500, status: "won", created: "2024-12-20 14:17" },
  { reserveId: "res-003", player: "Juan Perez", event: "Bayern vs PSG", stake: 50, potentialPayout: 175, status: "reserved", created: "2024-12-20 14:02" },
  { reserveId: "res-004", player: "Ana Garcia", event: "Boca vs River", stake: 500, potentialPayout: 1500, status: "lost", created: "2024-12-20 13:30" },
  { reserveId: "res-005", player: "Diego Torres", event: "Inter Miami vs LA Galaxy", stake: 25, potentialPayout: 62.5, status: "cancelled", created: "2024-12-20 12:45" },
  { reserveId: "res-006", player: "Carlos Mendez", event: "Atletico vs Sevilla", stake: 50, potentialPayout: 110, status: "won", created: "2024-12-19 18:00" },
  { reserveId: "res-007", player: "Maria Lopez", event: "Chelsea vs Arsenal", stake: 100, potentialPayout: 320, status: "lost", created: "2024-12-19 16:30" },
  { reserveId: "res-008", player: "Juan Perez", event: "Dortmund vs Leipzig", stake: 75, potentialPayout: 225, status: "won", created: "2024-12-19 14:00" },
  { reserveId: "res-009", player: "Ana Garcia", event: "Racing vs Independiente", stake: 300, potentialPayout: 900, status: "won", created: "2024-12-19 12:15" },
  { reserveId: "res-010", player: "Maria Lopez", event: "Napoli vs Juventus", stake: 150, potentialPayout: 375, status: "debited", created: "2024-12-19 10:00" },
  { reserveId: "res-011", player: "Carlos Mendez", event: "Ajax vs PSV", stake: 80, potentialPayout: 200, status: "reserved", created: "2024-12-20 15:00" },
  { reserveId: "res-012", player: "Ana Garcia", event: "Flamengo vs Palmeiras", stake: 200, potentialPayout: 600, status: "reserved", created: "2024-12-20 15:10" },
];

const statusVariant: Record<string, "info" | "success" | "danger" | "neutral"> = {
  reserved: "info",
  debited: "info",
  won: "success",
  lost: "danger",
  cancelled: "neutral",
};

export default function BetsPage() {
  const totalStake = bets.reduce((sum, b) => sum + b.stake, 0);
  const activeBets = bets.filter((b) => b.status === "reserved" || b.status === "debited").length;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)] flex items-center gap-2">
            <Receipt className="w-6 h-6 text-[var(--accent-primary)]" />
            Bets
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            All bet reservations and settlements
          </p>
        </div>
        <div className="flex items-center gap-4 text-sm text-[var(--text-secondary)]">
          <span>{bets.length} total</span>
          <span className="text-[var(--border-default)]">|</span>
          <span>{activeBets} active</span>
          <span className="text-[var(--border-default)]">|</span>
          <span>${totalStake.toLocaleString()} volume</span>
        </div>
      </div>

      {/* Table */}
      <Card className="p-0 overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Reserve ID</TableHead>
              <TableHead>Player</TableHead>
              <TableHead>Event</TableHead>
              <TableHead>Stake</TableHead>
              <TableHead>Potential Payout</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Created</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {bets.map((bet) => (
              <TableRow key={bet.reserveId}>
                <TableCell className="font-mono text-xs">{bet.reserveId}</TableCell>
                <TableCell className="font-medium text-[var(--text-primary)]">
                  {bet.player}
                </TableCell>
                <TableCell>{bet.event}</TableCell>
                <TableCell>${bet.stake.toLocaleString()}</TableCell>
                <TableCell>${bet.potentialPayout.toLocaleString()}</TableCell>
                <TableCell>
                  <Badge variant={statusVariant[bet.status]}>{bet.status}</Badge>
                </TableCell>
                <TableCell className="whitespace-nowrap">{bet.created}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
