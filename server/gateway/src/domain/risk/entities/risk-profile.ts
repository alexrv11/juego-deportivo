import { AggregateRoot } from "../../shared/aggregate-root";
import { createEvent } from "../../shared/domain-event";
import { RiskLevel } from "../value-objects/risk-level";
import { RiskScore } from "../value-objects/risk-score";
import type { SignalCode } from "../value-objects/signal";

export class RiskProfile extends AggregateRoot<string> {
  constructor(
    public readonly playerId: string,
    private _level: RiskLevel,
    private _score: RiskScore
  ) {
    super(playerId);
  }

  get level(): RiskLevel {
    return this._level;
  }

  get score(): RiskScore {
    return this._score;
  }

  applySignals(signals: SignalCode[]): void {
    if (signals.length === 0) return;

    const previousLevel = this._level;
    this._score = this._score.add(signals);
    this._level = RiskLevel.fromScore(this._score.value);

    if (previousLevel.value !== this._level.value) {
      this.addEvent(
        createEvent("RiskLevelChanged", {
          playerId: this.playerId,
          previousLevel: previousLevel.value,
          newLevel: this._level.value,
          score: this._score.value,
          triggeredBy: signals,
        })
      );
    }
  }

  overrideLevel(newLevel: RiskLevel, changedBy: string): void {
    const previous = this._level;
    this._level = newLevel;
    this.addEvent(
      createEvent("RiskLevelOverridden", {
        playerId: this.playerId,
        previousLevel: previous.value,
        newLevel: newLevel.value,
        changedBy,
      })
    );
  }

  static fromPersistence(playerId: string, level: string, score: number): RiskProfile {
    return new RiskProfile(
      playerId,
      new RiskLevel(level as RiskLevel["value"]),
      new RiskScore(score)
    );
  }
}
