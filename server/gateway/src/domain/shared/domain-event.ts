export interface DomainEvent {
  readonly name: string;
  readonly occurredAt: Date;
  readonly payload: Record<string, unknown>;
}

export function createEvent(
  name: string,
  payload: Record<string, unknown>
): DomainEvent {
  return { name, occurredAt: new Date(), payload };
}
