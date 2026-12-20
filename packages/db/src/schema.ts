import {
  pgTable,
  uuid,
  varchar,
  decimal,
  integer,
  boolean,
  timestamp,
  jsonb,
  index,
  check,
  primaryKey,
  unique,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const players = pgTable("players", {
  id: uuid("id").primaryKey().defaultRandom(),
  externalId: varchar("external_id", { length: 50 }).notNull().unique(),
  name: varchar("name", { length: 100 }).notNull(),
  balance: decimal("balance", { precision: 15, scale: 2 }).notNull().default("0"),
  riskLevel: varchar("risk_level", { length: 10 }).notNull().default("LOW"),
  riskScore: integer("risk_score").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
}, (table) => [
  check("balance_non_negative", sql`${table.balance} >= 0`),
]);

export const events = pgTable("events", {
  id: uuid("id").primaryKey().defaultRandom(),
  externalId: varchar("external_id", { length: 50 }).notNull().unique(),
  name: varchar("name", { length: 200 }).notNull(),
  homeTeam: varchar("home_team", { length: 100 }),
  awayTeam: varchar("away_team", { length: 100 }),
  status: varchar("status", { length: 20 }).notNull().default("upcoming"),
  startTime: timestamp("start_time", { withTimezone: true }),
});

export const markets = pgTable("markets", {
  id: uuid("id").primaryKey().defaultRandom(),
  eventId: uuid("event_id").references(() => events.id),
  name: varchar("name", { length: 100 }).notNull(),
  status: varchar("status", { length: 20 }).notNull().default("open"),
});

export const selections = pgTable("selections", {
  id: uuid("id").primaryKey().defaultRandom(),
  marketId: uuid("market_id").references(() => markets.id),
  name: varchar("name", { length: 100 }).notNull(),
  odds: decimal("odds", { precision: 10, scale: 2 }).notNull(),
  isLive: boolean("is_live").default(false),
  result: varchar("result", { length: 10 }),
});

export const bets = pgTable("bets", {
  id: uuid("id").primaryKey().defaultRandom(),
  reserveId: varchar("reserve_id", { length: 50 }).notNull().unique(),
  playerId: uuid("player_id").references(() => players.id),
  stake: decimal("stake", { precision: 15, scale: 2 }).notNull(),
  potentialPayout: decimal("potential_payout", { precision: 15, scale: 2 }).notNull(),
  currency: varchar("currency", { length: 3 }).notNull().default("USD"),
  status: varchar("status", { length: 20 }).notNull().default("reserved"),
  decisionReason: varchar("decision_reason", { length: 500 }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
}, (table) => [
  index("idx_bets_player_status").on(table.playerId, table.status),
  index("idx_bets_player_created").on(table.playerId, table.createdAt),
]);

export const betSelections = pgTable("bet_selections", {
  id: uuid("id").primaryKey().defaultRandom(),
  betId: uuid("bet_id").references(() => bets.id),
  eventId: varchar("event_id", { length: 50 }).notNull(),
  marketName: varchar("market_name", { length: 100 }).notNull(),
  selectionName: varchar("selection_name", { length: 100 }),
  odds: decimal("odds", { precision: 10, scale: 2 }).notNull(),
  isLive: boolean("is_live").default(false),
});

export const transactions = pgTable("transactions", {
  id: uuid("id").primaryKey().defaultRandom(),
  idempotencyKey: varchar("idempotency_key", { length: 100 }).notNull().unique(),
  playerId: uuid("player_id").references(() => players.id),
  betId: uuid("bet_id").references(() => bets.id),
  type: varchar("type", { length: 20 }).notNull(),
  amount: decimal("amount", { precision: 15, scale: 2 }).notNull(),
  balanceAfter: decimal("balance_after", { precision: 15, scale: 2 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
}, (table) => [
  index("idx_transactions_player").on(table.playerId),
]);

export const riskSignals = pgTable("risk_signals", {
  id: uuid("id").primaryKey().defaultRandom(),
  betId: uuid("bet_id").references(() => bets.id),
  playerId: uuid("player_id").references(() => players.id),
  signalCode: varchar("signal_code", { length: 30 }).notNull(),
  severity: varchar("severity", { length: 10 }).notNull(),
  details: jsonb("details"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
}, (table) => [
  index("idx_risk_signals_player").on(table.playerId),
  index("idx_risk_signals_bet").on(table.betId),
]);

export const riskRules = pgTable("risk_rules", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: varchar("code", { length: 50 }).notNull(),
  name: varchar("name", { length: 100 }).notNull(),
  description: varchar("description", { length: 500 }),
  riskLevel: varchar("risk_level", { length: 10 }).notNull(),
  value: decimal("value", { precision: 15, scale: 2 }).notNull(),
  isActive: boolean("is_active").default(true),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
}, (table) => [
  unique("uq_risk_rules_code_level").on(table.code, table.riskLevel),
]);

export const ruleChangeHistory = pgTable("rule_change_history", {
  id: uuid("id").primaryKey().defaultRandom(),
  ruleId: uuid("rule_id").references(() => riskRules.id),
  oldValue: decimal("old_value", { precision: 15, scale: 2 }),
  newValue: decimal("new_value", { precision: 15, scale: 2 }),
  changedBy: varchar("changed_by", { length: 100 }),
  changedAt: timestamp("changed_at", { withTimezone: true }).defaultNow(),
});

export const idempotencyKeys = pgTable("idempotency_keys", {
  userId: varchar("user_id", { length: 50 }).notNull(),
  idempotencyKey: varchar("idempotency_key", { length: 200 }).notNull(),
  source: varchar("source", { length: 50 }).notNull(),
  fingerprint: varchar("fingerprint", { length: 64 }).notNull(),
  status: varchar("status", { length: 12 }).notNull().default("in_progress"),
  lockedAt: timestamp("locked_at", { withTimezone: true }).notNull().defaultNow(),
  responseCode: integer("response_code"),
  responseBody: jsonb("response_body"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
}, (table) => [
  primaryKey({ columns: [table.userId, table.idempotencyKey] }),
  check("status_values", sql`${table.status} IN ('in_progress', 'completed', 'failed')`),
  index("idx_idempotency_expires").on(table.expiresAt),
  index("idx_idempotency_source").on(table.source),
]);
