export const queryKeys = {
  dashboard: ["dashboard"] as const,
  players: {
    all: ["players"] as const,
    detail: (id: string) => ["players", id] as const,
  },
  bets: {
    all: ["bets"] as const,
  },
  rules: {
    all: ["rules"] as const,
  },
  signals: {
    all: ["signals"] as const,
  },
} as const;
