"use client";

import { useBalance } from "../hooks/use-player";

export function BalanceDisplay() {
  const { balance, isLoading } = useBalance();

  const display = isLoading
    ? "$..."
    : `$${balance.toLocaleString("en-US", { minimumFractionDigits: 2 })}`;

  return (
    <span className="text-sm font-semibold text-[var(--text-primary)]">
      {display}
    </span>
  );
}
