import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "../lib/api";
import { queryKeys } from "../lib/query-keys";
import type { RiskLevel } from "@cashbet/types";

export interface RiskRule {
  id: string;
  code: string;
  name: string;
  description: string | null;
  riskLevel: RiskLevel;
  value: string;
  isActive: boolean;
}

export function useRules() {
  return useQuery({
    queryKey: queryKeys.rules.all,
    queryFn: () => apiFetch<RiskRule[]>("/rules"),
  });
}
