import { Router, type IRouter } from "express";
import { currentUserId, ensureUser } from "../middlewares/auth";
import { GetSessionResponse } from "@workspace/api-zod";
import { connectionFor, missingGmailConfiguration } from "../lib/gmail";
import { aiConfigured } from "../lib/ai";
import { expectedGmailCallback, gmailConfigurationIssues } from "../lib/gmail-configuration";

const router: IRouter = Router();
router.get("/session", async (req, res): Promise<void> => {
  const id = currentUserId(req);
  const user = id ? await ensureUser(id) : null;
  const connection = id ? await connectionFor(id) : null;
  const expectedRedirectUri = expectedGmailCallback(req);
  const issues = gmailConfigurationIssues(undefined, expectedRedirectUri ?? undefined);
  const missing = [...new Set([...missingGmailConfiguration(), ...issues.map((issue) => issue.message.split(" ")[0]!)])];
  res.json(GetSessionResponse.parse({
    authenticated: Boolean(id), name: user?.name || "", email: user?.email || "",
    gmailConnected: Boolean(connection), gmailEmail: connection?.gmailEmail || null,
    gmailOnboardingCompleted: Boolean(connection) || Boolean(user?.gmailOnboardingCompleted),
    gmailConfigured: !missing.length, aiConfigured: aiConfigured(), missingConfiguration: missing,
    gmailConfigurationIssues: issues.map((issue) => issue.message),
    gmailExpectedRedirectUri: expectedRedirectUri,
  }));
});
export default router;
