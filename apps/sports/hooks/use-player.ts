import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "../lib/api";
import { queryKeys } from "../lib/query-keys";

export interface PlayerBet {
  reserveId: string;
  stake: string;
  potentialPayout: string;
  status: string;
  createdAt: string;
  cashOutAmount: number | null;
}

export interface PlayerData {
  id: string;
  externalId: string;
  name: string;
  balance: string;
  riskLevel: string;
  riskScore: number;
  bets: PlayerBet[];
}

const CURRENT_PLAYER = "player-001";

export function useCurrentPlayer() {
  return useQuery({
    queryKey: queryKeys.players.detail(CURRENT_PLAYER),
    queryFn: () => apiFetch<PlayerData>(`/players/${CURRENT_PLAYER}`),
  });
}

export function useBalance() {
  const { data, isLoading } = useCurrentPlayer();
  const balance = data?.balance ? parseFloat(data.balance) : 0;
  return { balance, isLoading };
}
