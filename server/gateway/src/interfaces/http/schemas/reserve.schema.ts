import { z } from "zod";

export const reserveSchema = z.object({
  source: z.string().min(1),
  reserveId: z.string().min(1),
  playerId: z.string().min(1),
  currency: z.string().length(3),
  stake: z.string().refine((v) => parseFloat(v) > 0, "Stake must be positive"),
  potentialPayout: z.string().refine((v) => parseFloat(v) > 0, "Payout must be positive"),
  selections: z
    .array(
      z.object({
        eventId: z.string().min(1),
        market: z.string().min(1),
        odds: z.string().refine((v) => parseFloat(v) >= 1, "Odds must be >= 1"),
        isLive: z.boolean(),
      })
    )
    .min(1, "At least one selection required"),
});

export const debitSchema = z.object({
  source: z.string().min(1),
  reserveId: z.string().min(1),
  playerId: z.string().min(1),
});

export const settleSchema = z.object({
  source: z.string().min(1),
  reserveId: z.string().min(1),
  playerId: z.string().min(1),
  result: z.enum(["won", "lost"]),
  payout: z.string().optional(),
});

export const cancelSchema = z.object({
  source: z.string().min(1),
  reserveId: z.string().min(1),
  playerId: z.string().min(1),
});

export const cashOutSchema = z.object({
  source: z.string().min(1),
  reserveId: z.string().min(1),
  playerId: z.string().min(1),
});
