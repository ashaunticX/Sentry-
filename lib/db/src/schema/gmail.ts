import { pgTable, text, timestamp, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { usersTable } from "./users";

export const gmailConnectionsTable = pgTable("sentry_gmail_connections", {
  userId: text("user_id").primaryKey().references(() => usersTable.id, { onDelete: "cascade" }),
  gmailEmail: text("gmail_email").notNull(),
  encryptedAccessToken: text("encrypted_access_token").notNull(),
  encryptedRefreshToken: text("encrypted_refresh_token").notNull(),
  tokenExpiry: timestamp("token_expiry", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
export const oauthStatesTable = pgTable("sentry_oauth_states", {
  stateHash: text("state_hash").primaryKey(),
  userId: text("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  encryptedVerifier: text("encrypted_verifier").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
}, (t) => [index("sentry_oauth_expiry_idx").on(t.expiresAt)]);
export const insertGmailConnectionSchema = createInsertSchema(gmailConnectionsTable);
export type GmailConnection = typeof gmailConnectionsTable.$inferSelect;
