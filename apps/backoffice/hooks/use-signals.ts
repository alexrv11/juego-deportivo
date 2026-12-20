import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "../lib/api";
import { queryKeys } from "../lib/query-keys";

export interface SignalRow {
  id: string;
  signalCode: string;
  severity: string;
  details: Record<string, unknown> | null;
  createdAt: string;
  playerName: string;
  playerExternalId: string;
  betReserveId: string;
}

export function useSignals() {
  return useQuery({
    queryKey: queryKeys.signals.all,
    queryFn: () => apiFetch<SignalRow[]>("/signals"),
  });
}
