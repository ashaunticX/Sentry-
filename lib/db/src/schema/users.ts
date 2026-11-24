import { pgTable, text, timestamp, jsonb, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";

export const usersTable = pgTable("sentry_users", {
  id: text("id").primaryKey(),
  name: text("name").notNull().default(""),
  email: text("email").notNull().default(""),
  authenticationProvider: text("authentication_provider").notNull().default("clerk"),
  preferences: jsonb("preferences").$type<Record<string, unknown>>().notNull().default({}),
  gmailOnboardingCompleted: boolean("gmail_onboarding_completed").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
export const insertUserSchema = createInsertSchema(usersTable);
export type SentryUser = typeof usersTable.$inferSelect;
