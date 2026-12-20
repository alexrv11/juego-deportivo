import { createHash } from "crypto";

/**
 * Compute a SHA-256 fingerprint of a request body.
 * Used to detect key reuse with different parameters (Stripe pattern).
 *
 * Keys are sorted for canonical representation so that
 * { a: 1, b: 2 } and { b: 2, a: 1 } produce the same hash.
 */
export function fingerprint(params: Record<string, unknown>): string {
  const sorted = JSON.stringify(params, Object.keys(params).sort());
  return createHash("sha256").update(sorted).digest("hex");
}
