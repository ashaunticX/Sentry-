import { Router, type IRouter } from "express";
import { db, emailsTable, draftsTable } from "@workspace/db";
import { and, eq, gte, count, sql } from "drizzle-orm";
import { GetAnalyticsQueryParams, GetAnalyticsResponse } from "@workspace/api-zod";
import { categories } from "./emails";

const router: IRouter = Router();
router.get("/analytics", async (req, res): Promise<void> => {
  const { days = 7 } = GetAnalyticsQueryParams.parse(req.query);
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  start.setUTCDate(start.getUTCDate() - days + 1);
  const filter = and(eq(emailsTable.userId, req.userId), gte(emailsTable.processedAt, start));
  const grouped = await db.select({ category: emailsTable.category, count: count() }).from(emailsTable).where(filter).groupBy(emailsTable.category);
  const [replies] = await db.select({ total: count() }).from(emailsTable).where(and(filter, eq(emailsTable.requiresReply, true)));
  const draftFilter = and(eq(draftsTable.userId, req.userId), gte(draftsTable.createdAt, start));
  const [drafts] = await db.select({ total: count() }).from(draftsTable).where(draftFilter);
  const emailDate = sql<string>`to_char(${emailsTable.processedAt} AT TIME ZONE 'UTC', 'YYYY-MM-DD')`;
  const draftDate = sql<string>`to_char(${draftsTable.createdAt} AT TIME ZONE 'UTC', 'YYYY-MM-DD')`;
  const activity = await db.select({
    date: emailDate, processed: count(),
    urgent: sql<number>`count(*) FILTER (WHERE ${emailsTable.category} = 'Urgent')::int`,
  }).from(emailsTable).where(filter).groupBy(emailDate);
  const draftActivity = await db.select({ date: draftDate, drafts: count() }).from(draftsTable).where(draftFilter).groupBy(draftDate);
  res.json(GetAnalyticsResponse.parse({
    days, totalProcessed: grouped.reduce((sum, g) => sum + g.count, 0),
    urgentCount: grouped.find((g) => g.category === "Urgent")?.count || 0,
    requiresReplyCount: replies?.total || 0, draftsCount: drafts?.total || 0,
    distribution: categories.map((category) => ({ category, count: grouped.find((g) => g.category === category)?.count || 0 })),
    activity: Array.from({ length: days }, (_, index) => {
      const date = new Date(start); date.setUTCDate(date.getUTCDate() + index);
      const key = date.toISOString().slice(0, 10);
      return { date: key, processed: activity.find((p) => p.date === key)?.processed || 0, urgent: activity.find((p) => p.date === key)?.urgent || 0, drafts: draftActivity.find((p) => p.date === key)?.drafts || 0 };
    }),
  }));
});
export default router;
