import {
  SQSClient,
  SendMessageCommand,
  ReceiveMessageCommand,
  DeleteMessageCommand,
  CreateQueueCommand,
  GetQueueUrlCommand,
} from "@aws-sdk/client-sqs";
import type { DomainEvent } from "../../domain/shared/domain-event";
import type { EventBus } from "./event-bus";

type EventHandler = (event: DomainEvent) => Promise<void>;

interface SqsEventBusConfig {
  region: string;
  endpoint?: string; // ElasticMQ in dev, omit for real SQS
  queueName: string;
  credentials?: { accessKeyId: string; secretAccessKey: string };
  pollingIntervalMs?: number;
}

export class SqsEventBus implements EventBus {
  private client: SQSClient;
  private handlers = new Map<string, EventHandler[]>();
  private queueUrl: string | undefined;
  private queueName: string;
  private pollingIntervalMs: number;
  private polling = false;
  private abortController: AbortController | null = null;

  constructor(private config: SqsEventBusConfig) {
    this.client = new SQSClient({
      region: config.region,
      ...(config.endpoint && { endpoint: config.endpoint }),
      ...(config.credentials && { credentials: config.credentials }),
    });
    this.queueName = config.queueName;
    this.pollingIntervalMs = config.pollingIntervalMs ?? 1000;
  }

  async init(): Promise<void> {
    try {
      const result = await this.client.send(
        new GetQueueUrlCommand({ QueueName: this.queueName }),
      );
      this.queueUrl = result.QueueUrl;
    } catch {
      const result = await this.client.send(
        new CreateQueueCommand({ QueueName: this.queueName }),
      );
      this.queueUrl = result.QueueUrl;
    }
  }

  publish(event: DomainEvent): void {
    if (!this.queueUrl) {
      console.error("SqsEventBus: queue not initialized, dropping event", event.name);
      return;
    }

    const body = JSON.stringify({
      name: event.name,
      occurredAt: event.occurredAt.toISOString(),
      payload: event.payload,
    });

    this.client
      .send(
        new SendMessageCommand({
          QueueUrl: this.queueUrl,
          MessageBody: body,
          MessageAttributes: {
            EventName: { DataType: "String", StringValue: event.name },
          },
        }),
      )
      .catch((err) => {
        console.error(`SqsEventBus: failed to publish ${event.name}:`, err);
      });
  }

  subscribe(eventName: string, handler: EventHandler): void {
    const existing = this.handlers.get(eventName) ?? [];
    existing.push(handler);
    this.handlers.set(eventName, existing);
  }

  startPolling(): void {
    if (this.polling) return;
    this.polling = true;
    this.abortController = new AbortController();
    this.poll();
  }

  stopPolling(): void {
    this.polling = false;
    this.abortController?.abort();
    this.abortController = null;
  }

  private async poll(): Promise<void> {
    while (this.polling) {
      try {
        const response = await this.client.send(
          new ReceiveMessageCommand({
            QueueUrl: this.queueUrl,
            MaxNumberOfMessages: 10,
            WaitTimeSeconds: 10, // long polling
            MessageAttributeNames: ["EventName"],
          }),
        );

        for (const message of response.Messages ?? []) {
          if (!message.Body || !message.ReceiptHandle) continue;

          try {
            const parsed = JSON.parse(message.Body);
            const event: DomainEvent = {
              name: parsed.name,
              occurredAt: new Date(parsed.occurredAt),
              payload: parsed.payload,
            };

            const handlers = this.handlers.get(event.name) ?? [];
            for (const handler of handlers) {
              await handler(event);
            }

            await this.client.send(
              new DeleteMessageCommand({
                QueueUrl: this.queueUrl,
                ReceiptHandle: message.ReceiptHandle,
              }),
            );
          } catch (err) {
            console.error("SqsEventBus: handler error, message will retry:", err);
          }
        }
      } catch (err) {
        if (this.polling) {
          console.error("SqsEventBus: polling error:", err);
          await new Promise((r) => setTimeout(r, this.pollingIntervalMs));
        }
      }
    }
  }
}
