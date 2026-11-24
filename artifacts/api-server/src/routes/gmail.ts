import { Router, type IRouter } from "express";
import cookieParser from "cookie-parser";
import { and, eq } from "drizzle-orm";
import { db, emailsTable, usersTable, oauthStatesTable } from "@workspace/db";
import { ConnectGmailResponse, ProcessInboxBody, ProcessInboxResponse, GmailCallbackQueryParams, SkipGmailOnboardingResponse } from "@workspace/api-zod";
import { batchProcess } from "@workspace/integrations-openai-ai-server/batch";
import { authorizationUrl, completeAuthorization, disconnect, gmailFor, parseMessage } from "../lib/gmail";
import { hash } from "../lib/crypto";
import { AppError } from "../lib/errors";
import { withUserLock } from "../lib/lock";
import { analyzeEmail, aiConfigured } from "../lib/ai";
import { preferences } from "../lib/preferences";
import { expectedGmailCallback } from "../lib/gmail-configuration";
import { gmailFailureReason, validGmailStateCookie } from "../lib/gmail-oauth-errors";

const router: IRouter = Router();
router.use(cookieParser());
router.post("/gmail/connect", async (req, res): Promise<void> => {
  const expectedCallback = expectedGmailCallback(req);
  if (!expectedCallback) throw new AppError(400, "SENTRY could not determine the callback address. Open the app directly in a browser and try again.");
  const { state, url } = await authorizationUrl(req.userId, expectedCallback);
  const [user] = await db.select({ completed: usersTable.gmailOnboardingCompleted }).from(usersTable).where(eq(usersTable.id, req.userId));
  res.cookie("sentry_oauth_return", user?.completed ? "settings" : "onboarding", {
    httpOnly: true, secure: true, sameSite: "lax", maxAge: 10 * 60_000, path: "/api/gmail/callback",
  });
  res.cookie("sentry_oauth", hash(state), {
    httpOnly: true, secure: true, sameSite: "lax", maxAge: 10 * 60_000, path: "/api/gmail/callback",
  });
  res.json(ConnectGmailResponse.parse({ url }));
});
router.post("/gmail/onboarding/skip", async (req, res): Promise<void> => {
  await db.update(usersTable).set({ gmailOnboardingCompleted: true }).where(eq(usersTable.id, req.userId));
  res.json(SkipGmailOnboardingResponse.parse({ message: "You can connect Gmail later in Settings. No mailbox access was granted." }));
});
router.get("/gmail/callback", async (req, res): Promise<void> => {
  const q = GmailCallbackQueryParams.parse(req.query);
  const cookie = req.cookies?.sentry_oauth;
  const destination = req.cookies?.sentry_oauth_return === "settings" ? "/settings" : "/onboarding";
  res.clearCookie("sentry_oauth", { path: "/api/gmail/callback", secure: true, httpOnly: true, sameSite: "lax" });
  res.clearCookie("sentry_oauth_return", { path: "/api/gmail/callback", secure: true, httpOnly: true, sameSite: "lax" });
  if (!validGmailStateCookie(q.state, cookie)) {
    res.redirect(`${destination}?gmail=expired`); return;
  }
  if (req.query.error) {
    await db.delete(oauthStatesTable).where(and(eq(oauthStatesTable.stateHash, hash(q.state)), eq(oauthStatesTable.userId, req.userId)));
    res.redirect(`${destination}?gmail=${gmailFailureReason(req.query.error)}`); return;
  }
  if (!q.code) { res.redirect(`${destination}?gmail=failed`); return; }
  try {
    await withUserLock(req.userId, () => completeAuthorization(req.userId, q.code!, q.state!));
    res.redirect(`${destination}?gmail=connected`);
  } catch (error) {
    const reason = gmailFailureReason(error);
    req.log.warn({ type: error instanceof Error ? error.name : "UnknownError", reason }, "Gmail authorization did not complete");
    res.redirect(`${destination}?gmail=${reason}`);
  }
});
router.post("/gmail/disconnect", async (req, res): Promise<void> => {
  const revoked = await withUserLock(req.userId, () => disconnect(req.userId));
  res.json({ message: revoked ? "Gmail disconnected. Your Gmail messages and drafts were not changed." :
    "Gmail disconnected locally. Google could not confirm revocation; remove SENTRY access in your Google Account permissions." });
});
router.post("/gmail/process", async (req, res): Promise<void> => {
  const input = ProcessInboxBody.parse(req.body || {});
  if (input.pageToken && input.pageToken.length > 2048) throw new AppError(400, "Invalid pagination token.");
  if (!aiConfigured()) throw new AppError(503, "Configure the OpenAI AI integration before processing emails.");
  const result = await withUserLock(req.userId, async () => {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.userId));
    const prefs = preferences(user!.preferences, user!.name);
    const gmail = await gmailFor(req.userId);
    const { data } = await gmail.users.messages.list({ userId: "me", q: "is:unread -in:trash -in:spam", maxResults: prefs.batchLimit, pageToken: input.pageToken });
    let processed = 0; let skipped = 0; let failed = 0;
    await batchProcess(data.messages || [], async (entry) => {
      try {
      await batchProcess([entry], async (entry) => {
      if (!entry.id) { skipped++; return; }
      const [existing] = await db.select({ id: emailsTable.id }).from(emailsTable)
        .where(and(eq(emailsTable.userId, req.userId), eq(emailsTable.gmailMessageId, entry.id)));
      if (existing) { skipped++; return; }
      const message = await gmail.users.messages.get({ userId: "me", id: entry.id, format: "full" });
      const parsed = parseMessage(message.data);
      const analysis = await analyzeEmail(parsed, prefs);
      await db.insert(emailsTable).values({ ...parsed, ...analysis, userId: req.userId }).onConflictDoNothing();
      processed++;
      }, { concurrency: 1, retries: 2, minTimeout: 1000, maxTimeout: 8000 });
      } catch { failed++; }
    }, {
      concurrency: 2, retries: 0,
    });
    return {
      processed, skipped, failed, nextPageToken: data.nextPageToken || null,
      message: failed
        ? `Processed ${processed} emails; ${skipped} already processed; ${failed} failed. Failed messages were not saved and can be retried.`
        : `Processed ${processed} new emails. ${skipped} already processed. Gmail read status was not changed.`,
    };
  });
  res.json(ProcessInboxResponse.parse(result));
});
export default router;
