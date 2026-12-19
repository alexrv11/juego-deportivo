export interface IdempotencyService {
  check(key: string, client: unknown): Promise<unknown | null>;
  record(key: string, response: unknown, client: unknown): Promise<void>;
}
