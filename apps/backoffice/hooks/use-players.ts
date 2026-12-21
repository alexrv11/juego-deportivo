import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "../lib/api";
import { queryKeys } from "../lib/query-keys";
import type { RiskLevel } from "@cashbet/types";

export interface Player {
  id: string;
  externalId: string;
  name: string;
  balance: string;
  riskLevel: RiskLevel;
  riskScore: number;
}

export interface PlayerBet {
  reserveId: string;
  stake: string;
  potentialPayout: string;
  status: string;
  createdAt: string;
}

export interface PlayerSignal {
  signalCode: string;
  severity: string;
  details: Record<string, unknown> | null;
  createdAt: string;
}

export interface PlayerDetail extends Player {
  bets: PlayerBet[];
  signals: PlayerSignal[];
}

export function usePlayers() {
  return useQuery({
    queryKey: queryKeys.players.all,
    queryFn: () => apiFetch<Player[]>("/players"),
  });
}

export function usePlayer(id: string) {
  return useQuery({
    queryKey: queryKeys.players.detail(id),
    queryFn: () => apiFetch<PlayerDetail>(`/players/${id}`),
  });
}
