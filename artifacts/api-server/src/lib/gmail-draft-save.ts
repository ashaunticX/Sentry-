import { createHash } from "node:crypto";
import type { gmail_v1 } from "googleapis";
import type { StoredDraft, StoredEmail } from "@workspace/db";
import { rawReply } from "./gmail";
import { AppError } from "./errors";

// A narrow port keeps failure-injection tests on the same path as real saves.
export interface GmailDraftsApi {
  list(params: { userId: string; maxResults: number; pageToken?: string }): Promise<{ data: gmail_v1.Schema$ListDraftsResponse }>;
  get(params: { userId: string; id: string; format: string; fields: string }): Promise<{ data: gmail_v1.Schema$Draft }>;
  create(params: { userId: string; requestBody: gmail_v1.Schema$Draft }, options: { retry: false }): Promise<{ data: gmail_v1.Schema$Draft }>;
  update(params: { userId: string; id: string; requestBody: gmail_v1.Schema$Draft }): Promise<{ data: gmail_v1.Schema$Draft }>;
}

type LocalDraft = Pick<StoredDraft, "id" | "userId" | "createdAt" | "content" | "gmailDraftId" | "gmailCreateAttemptedAt">;
type OriginalEmail = Pick<StoredEmail, "senderEmail" | "subject" | "messageHeaderId" | "gmailThreadId">;

export function gmailDraftIdentity(local: Pick<LocalDraft, "id" | "userId" | "createdAt">) {
  // Stable across content edits and process restarts, distinct for each owner/local
  // draft lifetime. No account identifiers are exposed in the MIME headers.
  return createHash("sha256").update(JSON.stringify([local.userId, local.id, local.createdAt.toISOString()])).digest("hex");
}

async function findCreatedDraft(gmail: GmailDraftsApi, identity: string, threadId: string) {
  const matches = new Set<string>();
  const pages = new Set<string>();
  let pageToken: string | undefined;
  do {
    // Do not use Gmail search: its index can lag a successful create.
    const { data } = await gmail.list({ userId: "me", maxResults: 500, pageToken });
    for (const candidate of data.drafts ?? []) {
      if (!candidate.id) throw new AppError(502, "Gmail returned incomplete draft information. Retry saving later.");
      if (candidate.message?.threadId && candidate.message.threadId !== threadId) continue;
      const { data: draft } = await gmail.get({
        userId: "me", id: candidate.id, format: "full", fields: "id,message(threadId,payload/headers)",
      });
      const headers = draft.message?.payload?.headers ?? [];
      const header = (name: string) => headers.find((h) => h.name?.toLowerCase() === name)?.value?.trim();
      if (draft.message?.threadId === threadId &&
          header("x-sentry-draft-id") === identity &&
          header("message-id") === `<${identity}@drafts.sentry.invalid>`) {
        matches.add(candidate.id);
      }
    }
    pageToken = data.nextPageToken || undefined;
    if (pageToken && pages.has(pageToken)) throw new AppError(502, "Gmail draft lookup was incomplete. Retry saving later.");
    if (pageToken) pages.add(pageToken);
  } while (pageToken);
  if (matches.size > 1) throw new AppError(409, "More than one matching Gmail draft exists. Check Gmail before saving again.");
  return matches.values().next().value;
}

// The caller must hold the existing cross-process user lock throughout.
export async function saveGmailDraft<T>({
  local, email, gmail, persistAttempt, persistSaved,
}: {
  local: LocalDraft;
  email: OriginalEmail;
  gmail: GmailDraftsApi;
  persistAttempt: () => Promise<void>;
  persistSaved: (gmailDraftId: string) => Promise<T>;
}): Promise<T> {
  const identity = gmailDraftIdentity(local);
  const message = { raw: rawReply(email, local.content, identity), threadId: email.gmailThreadId };
  let gmailDraftId = local.gmailDraftId;
  if (!gmailDraftId && local.gmailCreateAttemptedAt) {
    gmailDraftId = await findCreatedDraft(gmail, identity, email.gmailThreadId) ?? null;
    // Absence is not proof of failure: the original request may still be running,
    // Gmail may not expose it yet, or the user may have sent/deleted the draft.
    // Never automatically issue another create after an ambiguous attempt.
    if (!gmailDraftId) throw new AppError(409, "The previous Gmail save is still unconfirmed. Check Gmail and retry later. No additional draft was created.");
  }
  if (!gmailDraftId) {
    // Commit intent before making the non-idempotent external call. This marker
    // deliberately survives all failures, including an unconfirmed response.
    await persistAttempt();
  }
  // There is intentionally no messages.send, drafts.send, or message mutation.
  const { data } = gmailDraftId
    ? await gmail.update({ userId: "me", id: gmailDraftId, requestBody: { message } })
    : await gmail.create({ userId: "me", requestBody: { message } }, { retry: false });
  if (!data.id || (gmailDraftId && data.id !== gmailDraftId)) {
    throw new AppError(502, "Gmail did not confirm the draft was saved. Check Gmail before retrying.");
  }
  return persistSaved(data.id);
}
