import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "../lib/api";
import { queryKeys } from "../lib/query-keys";
import type { BetSelection } from "../components/bet-slip";

interface PlaceBetParams {
  selections: BetSelection[];
  stake: number;
  eventExternalId: string;
  isLive: boolean;
}

export function usePlaceBet() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ selections, stake, eventExternalId, isLive }: PlaceBetParams) => {
      const totalOdds = selections.reduce((acc, s) => acc * s.odds, 1);
      const potentialPayout = stake * totalOdds;
      const reserveId = `web-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

      return apiFetch("/reserve", {
        method: "POST",
        body: JSON.stringify({
          source: "sports-web",
          reserveId,
          playerId: "player-001",
          currency: "USD",
          stake: stake.toFixed(2),
          potentialPayout: potentialPayout.toFixed(2),
          selections: selections.map((s) => ({
            eventId: eventExternalId,
            market: s.marketName,
            odds: s.odds.toFixed(2),
            isLive,
          })),
        }),
      });
    },
    onSuccess: () => {
      // Invalidate player data so balance + bet history refresh automatically
      queryClient.invalidateQueries({ queryKey: queryKeys.players.detail("player-001") });
    },
  });
}
