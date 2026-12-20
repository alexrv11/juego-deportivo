/**
 * Maps idempotency-related errors to proper HTTP status codes.
 * Follows Stripe's conventions:
 * - 409 Conflict: request is already being processed (retry later)
 * - 422 Unprocessable: key reused with different parameters
 */
export function mapIdempotencyError(
  error: Error
): { status: number; message: string } | null {
  if (error.message.includes("already being processed")) {
    return { status: 409, message: error.message };
  }

  if (error.message.includes("different request parameters")) {
    return { status: 422, message: error.message };
  }

  return null;
}
