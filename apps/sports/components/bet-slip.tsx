"use client";

import { X, Trash2 } from "lucide-react";
import { Button } from "@cashbet/ui";

export interface BetSelection {
  id: string;
  marketName: string;
  selectionName: string;
  odds: number;
}

interface BetSlipProps {
  selections: BetSelection[];
  stake: string;
  onStakeChange: (value: string) => void;
  onRemove: (id: string) => void;
  onClear: () => void;
  onPlaceBet: () => void;
  loading?: boolean;
}

export function BetSlip({
  selections,
  stake,
  onStakeChange,
  onRemove,
  onClear,
  onPlaceBet,
  loading,
}: BetSlipProps) {
  const stakeNum = parseFloat(stake) || 0;
  const totalOdds = selections.reduce((acc, s) => acc * s.odds, 1);
  const potentialPayout = stakeNum * totalOdds;

  if (selections.length === 0) {
    return (
      <div className="bg-[var(--background-card)] border border-[var(--border-default)] rounded-[var(--radius-lg)] p-6">
        <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-3">
          Bet Slip
        </h3>
        <p className="text-sm text-[var(--text-muted)] text-center py-6">
          Select a market to add to your bet slip
        </p>
      </div>
    );
  }

  return (
    <div className="bg-[var(--background-card)] border border-[var(--border-default)] rounded-[var(--radius-lg)] p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-[var(--text-primary)]">
          Bet Slip ({selections.length})
        </h3>
        <button
          onClick={onClear}
          className="flex items-center gap-1 text-xs text-[var(--text-muted)] hover:text-[var(--status-danger)] transition-colors"
        >
          <Trash2 className="h-3 w-3" />
          Clear
        </button>
      </div>

      <div className="space-y-3 mb-4">
        {selections.map((sel) => (
          <div
            key={sel.id}
            className="flex items-start justify-between gap-2 bg-[var(--background-primary)] rounded-[var(--radius-md)] p-3"
          >
            <div className="flex-1 min-w-0">
              <p className="text-xs text-[var(--text-muted)] truncate">
                {sel.marketName}
              </p>
              <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                {sel.selectionName}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-sm font-semibold text-[var(--accent-primary)]">
                {sel.odds.toFixed(2)}
              </span>
              <button
                onClick={() => onRemove(sel.id)}
                className="text-[var(--text-muted)] hover:text-[var(--status-danger)] transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {selections.length > 1 && (
        <div className="flex items-center justify-between text-xs text-[var(--text-muted)] mb-3 px-1">
          <span>Combined Odds</span>
          <span className="font-semibold text-[var(--text-primary)]">
            {totalOdds.toFixed(2)}
          </span>
        </div>
      )}

      <div className="mb-4">
        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
          Stake ($)
        </label>
        <input
          type="number"
          min="0"
          step="0.01"
          value={stake}
          onChange={(e) => onStakeChange(e.target.value)}
          placeholder="0.00"
          className="w-full bg-[var(--background-input)] border border-[var(--border-default)] rounded-[var(--radius-md)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)] focus:border-transparent"
        />
      </div>

      <div className="flex items-center justify-between text-sm mb-4 px-1">
        <span className="text-[var(--text-secondary)]">Potential Payout</span>
        <span className="font-bold text-[var(--status-success)]">
          ${potentialPayout.toFixed(2)}
        </span>
      </div>

      <Button
        className="w-full"
        size="lg"
        disabled={stakeNum <= 0 || selections.length === 0 || loading}
        onClick={onPlaceBet}
      >
        {loading ? "Placing..." : "Place Bet"}
      </Button>
    </div>
  );
}
