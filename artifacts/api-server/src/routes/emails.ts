import { Router, type IRouter } from "express";
import { db, emailsTable, draftsTable } from "@workspace/db";
import { and, eq, desc, asc, ilike, or, count } from "drizzle-orm";
import { GetEmailParams, GetEmailResponse, ListEmailsQueryParams, ListEmailsResponse, GetDashboardResponse } from "@workspace/api-zod";
import { AppError } from "../lib/errors";

const router: IRouter = Router();
export const categories = ["Urgent", "Important", "Normal", "Low Priority", "Promotional"] as const;

router.get("/emails", async (req, res): Promise<void> => {
  if (req.query.requiresReply !== undefined && !["true", "false"].includes(String(req.query.requiresReply))) {
    throw new AppError(400, "Reply filter must be true or false.");
  }
  const q = ListEmailsQueryParams.parse({
    ...req.query,
    ...(req.query.requiresReply !== undefined ? { requiresReply: req.query.requiresReply === "true" } : {}),
  });
  if (q.category && !categories.includes(q.category as typeof categories[number])) throw new AppError(400, "Invalid email category.");
  const page = q.page || 1;
  if (page > 100_000 || (q.search?.length || 0) > 200) throw new AppError(400, "Search or page is too large.");
  const search = q.search?.replace(/[%_\\]/g, "\\$&");
  const filter = and(
    eq(emailsTable.userId, req.userId),
    q.category ? eq(emailsTable.category, q.category) : undefined,
    q.requiresReply !== undefined ? eq(emailsTable.requiresReply, q.requiresReply) : undefined,
    search ? or(ilike(emailsTable.subject, `%${search}%`), ilike(emailsTable.sender, `%${search}%`), ilike(emailsTable.summary, `%${search}%`)) : undefined,
  );
  const [totals] = await db.select({ total: count() }).from(emailsTable).where(filter);
  const items = await db.select().from(emailsTable).where(filter)
    .orderBy(q.sort === "priority" ? desc(emailsTable.priorityScore) : q.sort === "oldest" ? asc(emailsTable.receivedAt) : desc(emailsTable.receivedAt), desc(emailsTable.id))
    .limit(25).offset((page - 1) * 25);
  res.json(ListEmailsResponse.parse({ items: items.map(serializeEmail), total: totals?.total || 0, page, pageSize: 25 }));
});
export function serializeEmail(email: typeof emailsTable.$inferSelect) {
  return { ...email, receivedAt: email.receivedAt.toISOString(), processedAt: email.processedAt.toISOString() };
}
router.get("/emails/:id", async (req, res): Promise<void> => {
  const { id } = GetEmailParams.parse(req.params);
  const [email] = await db.select().from(emailsTable).where(and(eq(emailsTable.id, id), eq(emailsTable.userId, req.userId)));
  if (!email) throw new AppError(404, "Email not found.");
  res.json(GetEmailResponse.parse(serializeEmail(email)));
});
router.get("/dashboard", async (req, res): Promise<void> => {
  const [totals] = await db.select({ total: count() }).from(emailsTable).where(eq(emailsTable.userId, req.userId));
  const grouped = await db.select({ category: emailsTable.category, count: count() }).from(emailsTable)
    .where(eq(emailsTable.userId, req.userId)).groupBy(emailsTable.category);
  const [replies] = await db.select({ total: count() }).from(emailsTable).where(and(eq(emailsTable.userId, req.userId), eq(emailsTable.requiresReply, true)));
  const [drafts] = await db.select({ total: count() }).from(draftsTable).where(eq(draftsTable.userId, req.userId));
  const recent = await db.select().from(emailsTable).where(eq(emailsTable.userId, req.userId)).orderBy(desc(emailsTable.receivedAt)).limit(6);
  const [last] = await db.select({ at: emailsTable.processedAt }).from(emailsTable).where(eq(emailsTable.userId, req.userId)).orderBy(desc(emailsTable.processedAt)).limit(1);
  res.json(GetDashboardResponse.parse({
    totalProcessed: totals?.total || 0, urgentCount: grouped.find((g) => g.category === "Urgent")?.count || 0,
    requiresReplyCount: replies?.total || 0, draftsCount: drafts?.total || 0,
    distribution: categories.map((category) => ({ category, count: grouped.find((g) => g.category === category)?.count || 0 })),
    recentEmails: recent.map(serializeEmail), lastProcessedAt: last?.at.toISOString() || null,
  }));
});
export default router;
