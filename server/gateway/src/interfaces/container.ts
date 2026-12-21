import type { Pool } from "pg";
import { PgWalletRepository } from "../infrastructure/persistence/pg-wallet.repository";
import { PgBetRepository } from "../infrastructure/persistence/pg-bet.repository";
import { PgRiskRepository } from "../infrastructure/persistence/pg-risk.repository";
import { PgIdempotencyStore } from "../infrastructure/persistence/pg-idempotency.store";
import { type EventBus, InMemoryEventBus } from "../infrastructure/messaging/event-bus";
import { SqsEventBus } from "../infrastructure/messaging/sqs-event-bus";
import { ReserveBetCommand } from "../application/commands/reserve-bet.command";
import { ConfirmBetCommand } from "../application/commands/confirm-bet.command";
import { SettleBetCommand } from "../application/commands/settle-bet.command";
import { CancelBetCommand } from "../application/commands/cancel-bet.command";
import { CashOutBetCommand } from "../application/commands/cashout-bet.command";
import { OnBetPlacedHandler } from "../application/event-handlers/on-bet-placed.handler";

export interface Container {
  reserveBetCommand: ReserveBetCommand;
  confirmBetCommand: ConfirmBetCommand;
  settleBetCommand: SettleBetCommand;
  cancelBetCommand: CancelBetCommand;
  cashOutBetCommand: CashOutBetCommand;
  eventBus: EventBus;
}

function createEventBus(): EventBus {
  const sqsEndpoint = process.env.SQS_ENDPOINT;
  const sqsQueueName = process.env.SQS_QUEUE_NAME;

  if (!sqsQueueName) {
    console.log("EventBus: using InMemoryEventBus (no SQS_QUEUE_NAME set)");
    return new InMemoryEventBus();
  }

  console.log(`EventBus: using SqsEventBus (queue=${sqsQueueName}, endpoint=${sqsEndpoint ?? "AWS"})`);
  return new SqsEventBus({
    region: process.env.AWS_REGION ?? "us-east-1",
    queueName: sqsQueueName,
    ...(sqsEndpoint && {
      endpoint: sqsEndpoint,
      credentials: { accessKeyId: "local", secretAccessKey: "local" },
    }),
  });
}

export async function createContainer(pool: Pool): Promise<Container> {
  const walletRepo = new PgWalletRepository();
  const betRepo = new PgBetRepository();
  const riskRepo = new PgRiskRepository(pool);
  const idempotency = new PgIdempotencyStore();
  const eventBus = createEventBus();

  if (eventBus.init) await eventBus.init();

  // Wire domain event handlers
  const onBetPlaced = new OnBetPlacedHandler(pool, riskRepo);
  eventBus.subscribe("BetPlaced", (event) => onBetPlaced.handle(event));

  if (eventBus.startPolling) eventBus.startPolling();

  return {
    reserveBetCommand: new ReserveBetCommand(pool, walletRepo, betRepo, riskRepo, idempotency, eventBus),
    confirmBetCommand: new ConfirmBetCommand(pool, betRepo, idempotency, eventBus),
    settleBetCommand: new SettleBetCommand(pool, walletRepo, betRepo, idempotency, eventBus),
    cancelBetCommand: new CancelBetCommand(pool, walletRepo, betRepo, idempotency, eventBus),
    cashOutBetCommand: new CashOutBetCommand(pool, walletRepo, betRepo, idempotency, eventBus),
    eventBus,
  };
}
