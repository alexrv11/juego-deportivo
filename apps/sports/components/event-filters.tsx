"use client";

import { useState } from "react";

type Filter = "all" | "live" | "upcoming";

interface EventFiltersProps {
  onFilterChange: (filter: Filter) => void;
}

export function EventFilters({ onFilterChange }: EventFiltersProps) {
  const [active, setActive] = useState<Filter>("all");

  const filters: { label: string; value: Filter }[] = [
    { label: "All", value: "all" },
    { label: "Live", value: "live" },
    { label: "Upcoming", value: "upcoming" },
  ];

  return (
    <div className="flex gap-2">
      {filters.map((f) => (
        <button
          key={f.value}
          onClick={() => {
            setActive(f.value);
            onFilterChange(f.value);
          }}
          className={`px-4 py-2 text-sm font-medium rounded-[var(--radius-md)] transition-colors ${
            active === f.value
              ? "bg-[var(--accent-primary)] text-white"
              : "bg-[var(--background-card)] text-[var(--text-secondary)] border border-[var(--border-default)] hover:bg-[var(--background-card-hover)]"
          }`}
        >
          {f.label}
        </button>
      ))}
    </div>
  );
}
