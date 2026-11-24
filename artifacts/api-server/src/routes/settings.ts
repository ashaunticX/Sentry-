import { Router, type IRouter } from "express";
import { clerkClient } from "@clerk/express";
import { db, usersTable, emailsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { GetSettingsResponse, UpdateSettingsBody, UpdateSettingsResponse } from "@workspace/api-zod";
import { preferences } from "../lib/preferences";
import { AppError } from "../lib/errors";
import { disconnect } from "../lib/gmail";
import { withUserLock } from "../lib/lock";

const router: IRouter = Router();
router.get("/settings", async (req, res): Promise<void> => {
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.userId));
  res.json(GetSettingsResponse.parse(preferences(user!.preferences, user!.name)));
});
router.patch("/settings", async (req, res): Promise<void> => {
  const input = UpdateSettingsBody.parse(req.body);
  if (input.automaticProcessing) throw new AppError(400, "Automatic processing is not enabled. Use manual processing to keep control of AI usage.");
  await db.update(usersTable).set({ name: input.name, preferences: input }).where(eq(usersTable.id, req.userId));
  res.json(UpdateSettingsResponse.parse(input));
});
router.delete("/privacy/analysis", async (req, res): Promise<void> => {
  await withUserLock(req.userId, async () => {
    // Cascades to local drafts only. Does not call any Gmail modification API.
    await db.delete(emailsTable).where(eq(emailsTable.userId, req.userId));
  });
  res.json({ message: "Local email analysis and application drafts deleted. Your Gmail messages and drafts were not changed." });
});
router.delete("/privacy/account", async (req, res): Promise<void> => {
  await withUserLock(req.userId, async () => {
    const revoked = await disconnect(req.userId);
    if (!revoked) throw new AppError(502, "Google could not confirm access revocation. Remove SENTRY in your Google Account permissions, then retry account deletion.");
    await clerkClient.users.deleteUser(req.userId);
    await db.delete(usersTable).where(eq(usersTable.id, req.userId));
  });
  res.json({ message: "SENTRY account and local data deleted. Gmail messages and drafts were not changed." });
});
export default router;
