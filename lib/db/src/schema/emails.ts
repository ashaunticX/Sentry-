import { pgTable, text, serial, timestamp, integer, boolean, jsonb, index, uniqueIndex, check } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { usersTable } from "./users";

export const emailsTable = pgTable("sentry_emails", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  gmailMessageId: text("gmail_message_id").notNull(),
  gmailThreadId: text("gmail_thread_id").notNull(),
  messageHeaderId: text("message_header_id").notNull().default(""),
  sender: text("sender").notNull(),
  senderEmail: text("sender_email").notNull(),
  recipient: text("recipient").notNull(),
  subject: text("subject").notNull(),
  body: text("body").notNull(),
  snippet: text("snippet").notNull(),
  receivedAt: timestamp("received_at", { withTimezone: true }).notNull(),
  category: text("category").notNull(),
  priorityScore: integer("priority_score").notNull(),
  urgencyLevel: text("urgency_level").notNull(),
  summary: text("summary").notNull(),
  keyPoints: jsonb("key_points").$type<string[]>().notNull().default([]),
  importantDates: jsonb("important_dates").$type<string[]>().notNull().default([]),
  requiresReply: boolean("requires_reply").notNull(),
  recommendedAction: text("recommended_action").notNull(),
  replyReasoning: text("reply_reasoning").notNull(),
  isUnread: boolean("is_unread").notNull().default(true),
  attachments: jsonb("attachments").$type<{ filename: string; mimeType: string; size: number }[]>().notNull().default([]),
  processedAt: timestamp("processed_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex("sentry_email_user_message_idx").on(t.userId, t.gmailMessageId),
  index("sentry_email_user_received_idx").on(t.userId, t.receivedAt),
  index("sentry_email_user_category_idx").on(t.userId, t.category),
  check("sentry_priority_range", sql`${t.priorityScore} >= 0 AND ${t.priorityScore} <= 100`),
]);
export const insertEmailSchema = createInsertSchema(emailsTable).omit({ id: true, processedAt: true });
export type StoredEmail = typeof emailsTable.$inferSelect;
