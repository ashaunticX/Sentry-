import { Router, type IRouter } from "express";
import { db, draftsTable, emailsTable, usersTable, type StoredDraft } from "@workspace/db";
import { and, eq, desc } from "drizzle-orm";
import {
  GenerateReplyBody, GenerateReplyParams, GenerateReplyResponse, ListDraftsResponse,
  UpdateDraftBody, UpdateDraftParams, UpdateDraftResponse, DeleteDraftParams,
  SaveGmailDraftParams, SaveGmailDraftResponse,
} from "@workspace/api-zod";
import { replyFor } from "../lib/ai";
import { preferences } from "../lib/preferences";
import { gmailFor, rawReply } from "../lib/gmail";
import { withUserLock } from "../lib/lock";
import { AppError } from "../lib/errors";

const router: IRouter = Router();
const serialize = (draft: StoredDraft) => ({ ...draft, createdAt: draft.createdAt.toISOString(), updatedAt: draft.updatedAt.toISOString() });
router.get("/drafts", async (req, res): Promise<void> => {
  const drafts = await db.select().from(draftsTable).where(eq(draftsTable.userId, req.userId)).orderBy(desc(draftsTable.updatedAt));
  res.json(ListDraftsResponse.parse(drafts.map(serialize)));
});
router.post("/emails/:id/reply", async (req, res): Promise<void> => {
  const { id } = GenerateReplyParams.parse(req.params);
  const { tone } = GenerateReplyBody.parse(req.body);
  const draft = await withUserLock(req.userId, async () => {
    const [email] = await db.select().from(emailsTable).where(and(eq(emailsTable.userId, req.userId), eq(emailsTable.id, id)));
    if (!email) throw new AppError(404, "Email not found.");
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.userId));
    const content = await replyFor(email, tone, preferences(user!.preferences, user!.name));
    const [saved] = await db.insert(draftsTable).values({
      userId: req.userId, emailId: id, subject: email.subject, recipient: email.senderEmail, content, tone,
    }).onConflictDoUpdate({
      target: [draftsTable.userId, draftsTable.emailId],
      set: { content, tone, status: "edited", updatedAt: new Date() },
    }).returning();
    return saved!;
  });
  res.json(GenerateReplyResponse.parse(serialize(draft)));
});
router.patch("/drafts/:id", async (req, res): Promise<void> => {
  const { id } = UpdateDraftParams.parse(req.params);
  const { content } = UpdateDraftBody.parse(req.body);
  if (!content.trim()) throw new AppError(400, "Reply cannot be blank.");
  const saved = await withUserLock(req.userId, async () => {
    const [draft] = await db.update(draftsTable).set({ content, status: "edited", updatedAt: new Date() })
      .where(and(eq(draftsTable.id, id), eq(draftsTable.userId, req.userId))).returning();
    if (!draft) throw new AppError(404, "Draft not found.");
    return draft;
  });
  res.json(UpdateDraftResponse.parse(serialize(saved)));
});
router.delete("/drafts/:id", async (req, res): Promise<void> => {
  const { id } = DeleteDraftParams.parse(req.params);
  await withUserLock(req.userId, async () => {
    const removed = await db.delete(draftsTable).where(and(eq(draftsTable.id, id), eq(draftsTable.userId, req.userId))).returning({ id: draftsTable.id });
    if (!removed.length) throw new AppError(404, "Draft not found.");
  });
  res.json({ message: "Application draft deleted. Any draft already saved in Gmail was left untouched." });
});
router.post("/drafts/:id/gmail", async (req, res): Promise<void> => {
  const { id } = SaveGmailDraftParams.parse(req.params);
  const draft = await withUserLock(req.userId, async () => {
    const [local] = await db.select().from(draftsTable).where(and(eq(draftsTable.id, id), eq(draftsTable.userId, req.userId)));
    if (!local) throw new AppError(404, "Draft not found.");
    const [email] = await db.select().from(emailsTable).where(and(eq(emailsTable.id, local.emailId), eq(emailsTable.userId, req.userId)));
    if (!email) throw new AppError(404, "Original email not found.");
    const gmail = await gmailFor(req.userId);
    const message = { raw: rawReply(email, local.content), threadId: email.gmailThreadId };
    // There is intentionally no messages.send or drafts.send API anywhere in SENTRY.
    const { data } = local.gmailDraftId
      ? await gmail.users.drafts.update({ userId: "me", id: local.gmailDraftId, requestBody: { message } })
      : await gmail.users.drafts.create({ userId: "me", requestBody: { message } });
    if (!data.id) throw new AppError(502, "Gmail did not confirm the draft was saved. Check Gmail before retrying.");
    const [saved] = await db.update(draftsTable).set({ gmailDraftId: data.id, status: "saved_to_gmail", updatedAt: new Date() })
      .where(and(eq(draftsTable.id, id), eq(draftsTable.userId, req.userId))).returning();
    return saved!;
  });
  res.json(SaveGmailDraftResponse.parse(serialize(draft)));
});
export default router;
