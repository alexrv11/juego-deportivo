import type { DomainEvent } from "../../domain/shared/domain-event";

type EventHandler = (event: DomainEvent) => Promise<void>;

export interface EventBus {
  publish(event: DomainEvent): void;
  subscribe(eventName: string, handler: EventHandler): void;
  init?(): Promise<void>;
  startPolling?(): void;
  stopPolling?(): void;
}

export class InMemoryEventBus implements EventBus {
  private handlers = new Map<string, EventHandler[]>();

  publish(event: DomainEvent): void {
    const eventHandlers = this.handlers.get(event.name) ?? [];
    for (const handler of eventHandlers) {
      handler(event).catch((err) => {
        console.error(`Event handler error for ${event.name}:`, err);
      });
    }
  }

  subscribe(eventName: string, handler: EventHandler): void {
    const existing = this.handlers.get(eventName) ?? [];
    existing.push(handler);
    this.handlers.set(eventName, existing);
  }
}
