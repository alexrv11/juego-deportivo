import Link from "next/link";
import { Trophy, Wallet } from "lucide-react";
import { EventsGrid } from "../components/events-grid";

export default function HomePage() {
  return (
    <div className="min-h-screen">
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
                className="text-sm font-medium text-[var(--accent-primary)]"
              >
                Events
              </Link>
              <Link
                href="/account"
                className="text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
              >
                My Bets
              </Link>
            </nav>

            <Link
              href="/account"
              className="flex items-center gap-2 bg-[var(--background-primary)] border border-[var(--border-default)] rounded-[var(--radius-md)] px-3 py-1.5 hover:border-[var(--border-hover)] transition-colors"
            >
              <Wallet className="h-4 w-4 text-[var(--accent-primary)]" />
              <span className="text-sm font-semibold text-[var(--text-primary)]">
                $5,000.00
              </span>
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">
            Upcoming Events
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            Browse live and upcoming matches to place your bets
          </p>
        </div>

        <EventsGrid />
      </main>
    </div>
  );
}
