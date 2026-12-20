import Link from "next/link";
import { ArrowLeft, Trophy, Wallet } from "lucide-react";
import { Card, Badge, Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@gannar/ui";

type BetStatus = "reserved" | "won" | "lost" | "cancelled";

interface RecentBet {
  reserveId: string;
  event: string;
  stake: number;
  odds: number;
  status: BetStatus;
  date: string;
}

const statusVariant: Record<BetStatus, "info" | "success" | "danger" | "neutral"> = {
  reserved: "info",
  won: "success",
  lost: "danger",
  cancelled: "neutral",
};

const recentBets: RecentBet[] = [
  { reserveId: "BET-001", event: "Real Madrid vs Barcelona", stake: 50, odds: 2.10, status: "reserved", date: "2026-12-20" },
  { reserveId: "BET-002", event: "Manchester City vs Liverpool", stake: 100, odds: 1.90, status: "won", date: "2026-12-19" },
  { reserveId: "BET-003", event: "Bayern Munich vs PSG", stake: 25, odds: 3.50, status: "lost", date: "2026-12-18" },
  { reserveId: "BET-004", event: "Boca Juniors vs River Plate", stake: 75, odds: 2.50, status: "cancelled", date: "2026-12-17" },
  { reserveId: "BET-005", event: "Inter Miami vs LA Galaxy", stake: 30, odds: 2.20, status: "won", date: "2026-12-16" },
];

export default function AccountPage() {
  const balance = 5000.0;

  return (
    <div className="min-h-screen">
      {/* Header */}
      <header className="border-b border-[var(--border-default)] bg-[var(--background-card)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-3">
              <Trophy className="h-6 w-6 text-[var(--accent-primary)]" />
              <span className="text-lg font-bold tracking-tight text-[var(--text-primary)]">
                GANNAR
              </span>
            </div>
            <nav className="flex items-center gap-6">
              <Link
                href="/"
                className="text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
              >
                Events
              </Link>
              <Link
                href="/account"
                className="text-sm font-medium text-[var(--accent-primary)]"
              >
                My Bets
              </Link>
            </nav>
            <div className="flex items-center gap-2 bg-[var(--background-primary)] border border-[var(--border-default)] rounded-[var(--radius-md)] px-3 py-1.5">
              <Wallet className="h-4 w-4 text-[var(--accent-primary)]" />
              <span className="text-sm font-semibold text-[var(--text-primary)]">
                ${balance.toLocaleString("en-US", { minimumFractionDigits: 2 })}
              </span>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Back button */}
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors mb-6"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Events
        </Link>

        {/* Balance card */}
        <Card className="mb-8 text-center py-8">
          <p className="text-sm font-medium text-[var(--text-muted)] uppercase tracking-wider mb-2">
            Available Balance
          </p>
          <p className="text-4xl font-bold text-[var(--text-primary)]">
            ${balance.toLocaleString("en-US", { minimumFractionDigits: 2 })}
          </p>
          <div className="flex items-center justify-center gap-2 mt-3">
            <Wallet className="h-4 w-4 text-[var(--accent-primary)]" />
            <span className="text-sm text-[var(--text-secondary)]">Main Wallet</span>
          </div>
        </Card>

        {/* Recent bets */}
        <div>
          <h2 className="text-lg font-semibold text-[var(--text-primary)] mb-4">
            Recent Bets
          </h2>
          <Card className="p-0 overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Reserve ID</TableHead>
                  <TableHead>Event</TableHead>
                  <TableHead>Stake</TableHead>
                  <TableHead>Odds</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentBets.map((bet) => (
                  <TableRow key={bet.reserveId}>
                    <TableCell>
                      <span className="font-mono text-xs">{bet.reserveId}</span>
                    </TableCell>
                    <TableCell>
                      <span className="text-[var(--text-primary)]">{bet.event}</span>
                    </TableCell>
                    <TableCell>${bet.stake.toFixed(2)}</TableCell>
                    <TableCell>{bet.odds.toFixed(2)}</TableCell>
                    <TableCell>
                      <Badge variant={statusVariant[bet.status]}>
                        {bet.status.charAt(0).toUpperCase() + bet.status.slice(1)}
                      </Badge>
                    </TableCell>
                    <TableCell>{bet.date}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </div>
      </main>
    </div>
  );
}
