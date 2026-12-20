import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "../lib/api";
import { queryKeys } from "../lib/query-keys";

export interface DashboardData {
  totalPlayers: number;
  totalBets: number;
  activeBets: number;
  totalVolume: string;
  totalAlerts: number;
  criticalAlerts: number;
}

export function useDashboard() {
  return useQuery({
    queryKey: queryKeys.dashboard,
    queryFn: () => apiFetch<DashboardData>("/dashboard"),
  });
}
