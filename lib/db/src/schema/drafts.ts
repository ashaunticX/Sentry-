import { pgTable, text, serial, timestamp, integer, index, uniqueIndex } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { usersTable } from "./users";
import { emailsTable } from "./emails";

export const draftsTable = pgTable("sentry_drafts", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  emailId: integer("email_id").notNull().references(() => emailsTable.id, { onDelete: "cascade" }),
  subject: text("subject").notNull(),
  recipient: text("recipient").notNull(),
  content: text("content").notNull(),
  tone: text("tone").notNull(),
  status: text("status").notNull().default("local"),
  gmailDraftId: text("gmail_draft_id"),
  gmailCreateAttemptedAt: timestamp("gmail_create_attempted_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index("sentry_draft_user_idx").on(t.userId),
  uniqueIndex("sentry_draft_user_email_idx").on(t.userId, t.emailId),
]);
export const insertDraftSchema = createInsertSchema(draftsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type StoredDraft = typeof draftsTable.$inferSelect;
