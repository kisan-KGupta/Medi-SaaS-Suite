import { pgTable, text, serial, timestamp, integer, index } from "drizzle-orm/pg-core";
import { pharmaciesTable } from "./pharmacies";
import { usersTable } from "./users";

export const auditLogsTable = pgTable(
  "audit_logs",
  {
    id: serial("id").primaryKey(),
    pharmacyId: integer("pharmacy_id").references(() => pharmaciesTable.id, { onDelete: "cascade" }),
    userId: integer("user_id").references(() => usersTable.id, { onDelete: "set null" }),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id"),
    details: text("details"),
    ipAddress: text("ip_address"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_audit_logs_pharmacy_created").on(table.pharmacyId, table.createdAt),
    index("idx_audit_logs_action").on(table.action),
  ]
);

export const passwordResetTokensTable = pgTable("password_reset_tokens", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const pharmacyRequestsTable = pgTable("pharmacy_requests", {
  id: serial("id").primaryKey(),
  pharmacyName: text("pharmacy_name").notNull(),
  ownerName: text("owner_name").notNull(),
  email: text("email").notNull(),
  phone: text("phone"),
  address: text("address"),
  planId: text("plan_id").notNull().default("professional"),
  notes: text("notes"),
  status: text("status").notNull().default("PENDING"), // PENDING | APPROVED | REJECTED
  pharmacyId: integer("pharmacy_id").references(() => pharmaciesTable.id, { onDelete: "set null" }),
  generatedUsername: text("generated_username"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
});

export type AuditLog = typeof auditLogsTable.$inferSelect;
export type PasswordResetToken = typeof passwordResetTokensTable.$inferSelect;
export type PharmacyRequest = typeof pharmacyRequestsTable.$inferSelect;
