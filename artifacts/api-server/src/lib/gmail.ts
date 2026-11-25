import { google, type gmail_v1 } from "googleapis";
import { randomBytes } from "node:crypto";
import { and, eq, gt, lt } from "drizzle-orm";
import { db, gmailConnectionsTable, oauthStatesTable, usersTable } from "@workspace/db";
import { encrypt, decrypt, hash } from "./crypto";
import { AppError } from "./errors";
import { convert } from "html-to-text";
import { configuredGmailRedirectUri, gmailConfigurationIssues } from "./gmail-configuration";
import { completeGmailAuthorization, type GmailAuthorizationDependencies, type GmailOAuthTokens } from "./gmail-authorization";
import { GmailAuthorizationError, gmailFailureReason } from "./gmail-oauth-errors";

export const gmailScopes = [
  "https://www.googleapis.com/auth/gmail.readonly",
  "https://www.googleapis.com/auth/gmail.compose",
];

export function missingGmailConfiguration() {
  return [...new Set(gmailConfigurationIssues().map((issue) => issue.message.split(" ")[0]!))];
}
function oauthClient(expectedRedirectUri?: string) {
  const issues = gmailConfigurationIssues(undefined, expectedRedirectUri);
  if (issues.length) throw new AppError(503, `Gmail connection setup needs attention. ${issues.map((issue) => issue.message).join(" ")}${expectedRedirectUri ? ` Expected callback: ${expectedRedirectUri}` : ""}`);
  return new google.auth.OAuth2(process.env.GOOGLE_CLIENT_ID, process.env.GOOGLE_CLIENT_SECRET, configuredGmailRedirectUri());
}
export async function connectionFor(userId: string) {
  const [connection] = await db.select().from(gmailConnectionsTable).where(eq(gmailConnectionsTable.userId, userId));
  return connection;
}
export async function authorizationUrl(userId: string, expectedRedirectUri?: string) {
  const client = oauthClient(expectedRedirectUri);
  const state = randomBytes(32).toString("base64url");
  const verifier = await client.generateCodeVerifierAsync();
  await db.delete(oauthStatesTable).where(lt(oauthStatesTable.expiresAt, new Date()));
  await db.insert(oauthStatesTable).values({
    stateHash: hash(state), userId,
    encryptedVerifier: encrypt(verifier.codeVerifier, userId),
    expiresAt: new Date(Date.now() + 10 * 60_000),
  });
  return { state, url: client.generateAuthUrl({
    access_type: "offline", prompt: "consent", scope: gmailScopes, state,
    code_challenge: verifier.codeChallenge,
    code_challenge_method: "S256" as never,
  }) };
}
export async function completeAuthorization(userId: string, code: string, state: string) {
  const dependencies: GmailAuthorizationDependencies = {
    async consumeVerifier(ownerId, requestedState) {
      const [entry] = await db.delete(oauthStatesTable).where(and(
        eq(oauthStatesTable.stateHash, hash(requestedState)), eq(oauthStatesTable.userId, ownerId),
        gt(oauthStatesTable.expiresAt, new Date()),
      )).returning();
      return entry ? decrypt(entry.encryptedVerifier, ownerId) : null;
    },
    async exchangeCode(authorizationCode, verifier) {
      const client = oauthClient();
      const { tokens } = await client.getToken({ code: authorizationCode, codeVerifier: verifier });
      return tokens;
    },
    async getMailboxAddress(tokens: GmailOAuthTokens) {
      const client = oauthClient();
      client.setCredentials({
        access_token: tokens.access_token ?? undefined,
        refresh_token: tokens.refresh_token ?? undefined,
        scope: tokens.scope ?? undefined,
        expiry_date: tokens.expiry_date ?? undefined,
      });
      const gmail = google.gmail({ version: "v1", auth: client });
      const { data } = await gmail.users.getProfile({ userId: "me" });
      return data.emailAddress || null;
    },
    async persistConnection(ownerId, email, tokens) {
      if (!tokens.access_token || !tokens.refresh_token) {
        throw new GmailAuthorizationError("permissions", "Google did not grant all Gmail permissions and offline access.");
      }
      const record = {
        userId: ownerId, gmailEmail: email,
        encryptedAccessToken: encrypt(tokens.access_token, ownerId),
        encryptedRefreshToken: encrypt(tokens.refresh_token, ownerId),
        tokenExpiry: new Date(tokens.expiry_date ?? Date.now() + 3_600_000),
      };
      await db.transaction(async (tx) => {
        await tx.insert(gmailConnectionsTable).values(record).onConflictDoUpdate({
          target: gmailConnectionsTable.userId, set: record,
        });
        await tx.update(usersTable).set({ gmailOnboardingCompleted: true }).where(eq(usersTable.id, ownerId));
      });
    },
  };
  await completeGmailAuthorization(userId, code, state, dependencies);
}

export async function gmailFor(userId: string) {
  const connection = await connectionFor(userId);
  if (!connection) throw new AppError(409, "Connect your Gmail account in Settings first.");
  const client = oauthClient();
  client.setCredentials({
    access_token: decrypt(connection.encryptedAccessToken, userId),
    refresh_token: decrypt(connection.encryptedRefreshToken, userId),
    expiry_date: connection.tokenExpiry.getTime(),
  });
  try {
    await client.getAccessToken();
  } catch {
    throw new AppError(409, "Gmail access has expired or was revoked. Disconnect and reconnect Gmail in Settings.");
  }
  if (client.credentials.access_token) {
    await db.update(gmailConnectionsTable).set({
      encryptedAccessToken: encrypt(client.credentials.access_token, userId),
      encryptedRefreshToken: encrypt(client.credentials.refresh_token || decrypt(connection.encryptedRefreshToken, userId), userId),
      tokenExpiry: new Date(client.credentials.expiry_date ?? Date.now() + 3_600_000),
    }).where(eq(gmailConnectionsTable.userId, userId));
  }
  return google.gmail({ version: "v1", auth: client });
}

export async function disconnect(userId: string) {
  const connection = await connectionFor(userId);
  let revoked = true;
  if (connection) {
    try {
      await oauthClient().revokeToken(decrypt(connection.encryptedRefreshToken, userId));
    } catch { revoked = false; }
  }
  await db.delete(gmailConnectionsTable).where(eq(gmailConnectionsTable.userId, userId));
  await db.delete(oauthStatesTable).where(eq(oauthStatesTable.userId, userId));
  return revoked;
}

function decode(raw?: string | null) {
  return raw ? Buffer.from(raw, "base64url").toString("utf8") : "";
}
function bodyParts(part: gmail_v1.Schema$MessagePart): { plain: string[]; html: string[]; attachments: { filename: string; mimeType: string; size: number }[] } {
  const result = { plain: [] as string[], html: [] as string[], attachments: [] as { filename: string; mimeType: string; size: number }[] };
  if (part.filename) {
    result.attachments.push({ filename: part.filename, mimeType: part.mimeType || "application/octet-stream", size: part.body?.size || 0 });
  } else if (part.mimeType === "text/plain") result.plain.push(decode(part.body?.data));
  else if (part.mimeType === "text/html") result.html.push(decode(part.body?.data));
  for (const child of part.parts || []) {
    const nested = bodyParts(child);
    result.plain.push(...nested.plain); result.html.push(...nested.html); result.attachments.push(...nested.attachments);
  }
  return result;
}
export function parseMessage(message: gmail_v1.Schema$Message) {
  const header = (name: string) => message.payload?.headers?.find((h) => h.name?.toLowerCase() === name.toLowerCase())?.value || "";
  const from = header("from");
  const address = from.match(/<([^<>]+)>/)?.[1] || from.trim();
  const sender = from.replace(/<[^<>]*>/g, "").trim().replace(/^["']|["']$/g, "").trim() || address;
  const content = bodyParts(message.payload || {});
  const body = content.plain.join("\n").trim() || convert(content.html.join("\n"), { wordwrap: false, selectors: [{ selector: "img", format: "skip" }] });
  const ms = Number(message.internalDate);
  return {
    gmailMessageId: message.id || "",
    gmailThreadId: message.threadId || "",
    messageHeaderId: header("message-id").replace(/[\r\n]/g, ""),
    sender, senderEmail: address, recipient: header("to"), subject: header("subject") || "(No subject)",
    body: body.slice(0, 150_000), snippet: message.snippet || "",
    receivedAt: new Date(Number.isFinite(ms) && ms > 0 ? ms : Date.now()),
    isUnread: message.labelIds?.includes("UNREAD") ?? false,
    attachments: content.attachments,
  };
}

export function rawReply(email: { senderEmail: string; subject: string; messageHeaderId: string }, content: string, draftIdentity?: string) {
  if (draftIdentity && !/^[a-f0-9]{64}$/.test(draftIdentity)) throw new AppError(400, "Invalid application draft identity.");
  const recipient = email.senderEmail.replace(/[\r\n]/g, "");
  if (!/^[^<>\s@]+@[^<>\s@]+$/.test(recipient)) throw new AppError(400, "The original sender does not have a valid reply address.");
  const subject = `=?UTF-8?B?${Buffer.from(/^re:/i.test(email.subject) ? email.subject : `Re: ${email.subject}`).toString("base64")}?=`;
  const headerId = email.messageHeaderId.replace(/[\r\n]/g, "");
  const lines = [
    `To: ${recipient}`, `Subject: ${subject}`, "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=UTF-8", "Content-Transfer-Encoding: base64",
    ...(draftIdentity ? [`Message-ID: <${draftIdentity}@drafts.sentry.invalid>`, `X-Sentry-Draft-ID: ${draftIdentity}`] : []),
    ...(headerId ? [`In-Reply-To: ${headerId}`, `References: ${headerId}`] : []),
    "", Buffer.from(content.replace(/\r?\n/g, "\r\n")).toString("base64").match(/.{1,76}/g)?.join("\r\n") || "",
  ];
  return Buffer.from(lines.join("\r\n")).toString("base64url");
}
