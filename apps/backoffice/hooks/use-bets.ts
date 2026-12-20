import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "../lib/api";
import { queryKeys } from "../lib/query-keys";

export interface BetRow {
  reserveId: string;
  playerName: string;
  playerExternalId: string;
  stake: string;
  potentialPayout: string;
  status: string;
  createdAt: string;
  selections: { eventId: string; marketName: string; selectionName: string }[] | null;
}

export function useBets() {
  return useQuery({
    queryKey: queryKeys.bets.all,
    queryFn: () => apiFetch<BetRow[]>("/bets"),
  });
}
