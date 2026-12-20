export type ClaimResult =
  | { status: "claimed" }
  | { status: "completed"; response: unknown }
  | { status: "in_progress" }
  | { status: "fingerprint_mismatch" };

export interface IdempotencyService {
  claim(userId: string, key: string, source: string, fingerprint: string, client: unknown): Promise<ClaimResult>;
  complete(userId: string, key: string, responseCode: number, response: unknown, client: unknown): Promise<void>;
  fail(userId: string, key: string, client: unknown): Promise<void>;
}
