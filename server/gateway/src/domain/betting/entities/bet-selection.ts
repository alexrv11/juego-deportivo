import { Entity } from "../../shared/entity";
import { Odds } from "../value-objects/odds";

export class BetSelection extends Entity<string> {
  constructor(
    id: string,
    public readonly eventId: string,
    public readonly marketName: string,
    public readonly selectionName: string | null,
    public readonly odds: Odds,
    public readonly isLive: boolean
  ) {
    super(id);
  }
}
