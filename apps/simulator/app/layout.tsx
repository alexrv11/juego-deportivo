import type { Metadata } from "next";
import { montserrat } from "@cashbet/ui/theme";
import "./globals.css";
import { Terminal } from "lucide-react";
import { NavLinks } from "./nav-links";

export const metadata: Metadata = {
  title: "CASHBET Simulator",
  description: "QA & Demo tool for generating betting activity",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={montserrat.variable}>
      <body className="min-h-screen antialiased">
        <header className="border-b border-[var(--border-default)] bg-[var(--background-card)]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between">
            <div className="flex items-center gap-6">
              <div className="flex items-center gap-3">
                <Terminal className="h-5 w-5 text-[var(--accent-primary)]" />
                <h1 className="text-lg font-semibold text-[var(--text-primary)] tracking-tight">
                  CASHBET <span className="text-[var(--accent-primary)]">Simulator</span>
                </h1>
              </div>
              <NavLinks />
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-block h-2 w-2 rounded-full bg-[var(--status-success)] animate-pulse" />
              <span className="text-xs text-[var(--text-muted)]">Ready</span>
            </div>
          </div>
        </header>
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {children}
        </main>
      </body>
    </html>
  );
}
