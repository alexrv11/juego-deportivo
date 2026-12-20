import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "../lib/api";
import { queryKeys } from "../lib/query-keys";

export interface SportEvent {
  id: string;
  externalId: string;
  name: string;
  homeTeam: string;
  awayTeam: string;
  status: "live" | "upcoming";
  startTime: string;
  marketCount: number;
}

export function useEvents() {
  return useQuery({
    queryKey: queryKeys.events.all,
    queryFn: () => apiFetch<SportEvent[]>("/events"),
  });
}

export interface Selection {
  id: string;
  name: string;
  odds: string;
  isLive: boolean;
}

export interface Market {
  id: string;
  name: string;
  status: string;
  selections: Selection[];
}

export interface EventDetail extends Omit<SportEvent, "marketCount"> {
  markets: Market[];
}

export function useEvent(eventId: string) {
  return useQuery({
    queryKey: queryKeys.events.detail(eventId),
    queryFn: () => apiFetch<EventDetail>(`/events/${eventId}`),
  });
}
