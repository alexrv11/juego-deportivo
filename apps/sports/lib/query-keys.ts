export const queryKeys = {
  events: {
    all: ["events"] as const,
    detail: (id: string) => ["events", id] as const,
  },
  players: {
    detail: (id: string) => ["players", id] as const,
  },
} as const;
