export type EventStatus = "upcoming" | "live" | "finished";
export type MarketStatus = "open" | "suspended" | "settled";

export interface SportEvent {
  id: string;
  externalId: string;
  name: string;
  homeTeam: string | null;
  awayTeam: string | null;
  status: EventStatus;
  startTime: Date | null;
}

export interface Market {
  id: string;
  eventId: string;
  name: string;
  status: MarketStatus;
}

export interface Selection {
  id: string;
  marketId: string;
  name: string;
  odds: number;
  isLive: boolean;
  result: string | null;
}
