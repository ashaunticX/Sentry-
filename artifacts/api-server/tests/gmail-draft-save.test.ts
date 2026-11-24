import { test } from "node:test";
import assert from "node:assert/strict";
import type { gmail_v1 } from "googleapis";
import { gmailDraftIdentity, saveGmailDraft, type GmailDraftsApi } from "../src/lib/gmail-draft-save";
import { AppError } from "../src/lib/errors";

function fixture() {
  const local = {
    id: 12, userId: "owner", createdAt: new Date("2026-11-24T10:00:00Z"),
    content: "First reply", gmailDraftId: null as string | null, gmailCreateAttemptedAt: null as Date | null,
  };
  const email = { senderEmail: "sender@example.org", subject: "Question", messageHeaderId: "<original@example.org>", gmailThreadId: "thread" };
  const remote = new Map<string, gmail_v1.Schema$Draft>();
  const calls = { create: 0, update: 0, list: 0, get: 0, attempt: 0, persist: 0 };
  let failAttempt = false;
  let failPersist = false;
  let timeoutAfterCreate = false;
  let omitCreatedId = false;
  function fromRaw(id: string, message: gmail_v1.Schema$Message = {}) {
    const mime = Buffer.from(message.raw!, "base64url").toString();
    return {
      id, message: { threadId: message.threadId, payload: {
        headers: mime.split("\r\n\r\n")[0]!.split("\r\n").map((line) => {
          const colon = line.indexOf(":");
          return { name: line.slice(0, colon), value: line.slice(colon + 1).trim() };
        }),
      } },
    };
  }
  const gmail: GmailDraftsApi = {
    async create(params, options) {
      assert.equal(options.retry, false, "non-idempotent creates must not be retried by the HTTP client");
      assert.ok(local.gmailCreateAttemptedAt, "intent must be durable before Gmail is called");
      calls.create++;
      const id = `remote-${calls.create}`;
      remote.set(id, fromRaw(id, params.requestBody.message!));
      if (timeoutAfterCreate) throw new Error("transport timeout after Gmail committed");
      return { data: omitCreatedId ? {} : { id } };
    },
    async update(params) {
      calls.update++;
      if (!remote.has(params.id)) throw new AppError(404, "Remote draft missing");
      remote.set(params.id, fromRaw(params.id, params.requestBody.message!));
      return { data: { id: params.id } };
    },
    async list() {
      calls.list++;
      return { data: { drafts: [...remote.values()].map((d) => ({ id: d.id, message: { threadId: d.message?.threadId } })) } };
    },
    async get(params) {
      calls.get++;
      assert.equal(params.format, "full");
      assert.equal(params.fields, "id,message(threadId,payload/headers)");
      return { data: remote.get(params.id)! };
    },
  };
  const persistAttempt = async () => {
    calls.attempt++;
    if (failAttempt) throw new Error("database intent write failed");
    local.gmailCreateAttemptedAt = new Date();
  };
  const persistSaved = async (id: string) => {
    calls.persist++;
    if (failPersist) throw new Error("database final write failed");
    local.gmailDraftId = id;
    return { ...local, status: "saved_to_gmail" };
  };
  return {
    local, email, remote, gmail, calls,
    set failAttempt(value: boolean) { failAttempt = value; },
    set failPersist(value: boolean) { failPersist = value; },
    set timeoutAfterCreate(value: boolean) { timeoutAfterCreate = value; },
    set omitCreatedId(value: boolean) { omitCreatedId = value; },
    // Fresh arguments mimic a new process/request reading the durable record.
    save: () => saveGmailDraft({ local: { ...local }, email, gmail, persistAttempt, persistSaved }),
  };
}

test("Gmail success/database failure recovers the same draft across retries and content edits", async () => {
  const f = fixture();
  f.failPersist = true;
  await assert.rejects(f.save(), /database final write failed/);
  assert.equal(f.local.gmailDraftId, null);
  assert.ok(f.local.gmailCreateAttemptedAt);
  assert.equal(f.remote.size, 1);
  f.local.content = "Edited reply after restart";
  await assert.rejects(f.save(), /database final write failed/);
  assert.equal(f.calls.create, 1);
  f.failPersist = false;
  const saved = await f.save();
  assert.equal(saved.gmailDraftId, "remote-1");
  assert.equal(saved.status, "saved_to_gmail");
  await f.save();
  assert.equal(f.calls.create, 1);
  assert.equal(f.calls.update, 3);
  assert.equal(f.remote.size, 1);
});

test("a timeout after Gmail creation is reconciled instead of creating again", async () => {
  const f = fixture();
  f.timeoutAfterCreate = true;
  await assert.rejects(f.save(), /transport timeout/);
  f.timeoutAfterCreate = false;
  assert.equal((await f.save()).gmailDraftId, "remote-1");
  assert.equal(f.calls.create, 1);
});

test("an unconfirmed create response is reconciled on retry", async () => {
  const f = fixture();
  f.omitCreatedId = true;
  await assert.rejects(f.save(), /did not confirm/);
  assert.equal((await f.save()).gmailDraftId, "remote-1");
  assert.equal(f.calls.create, 1);
});

test("failure to commit intent prevents any Gmail write", async () => {
  const f = fixture();
  f.failAttempt = true;
  await assert.rejects(f.save(), /database intent write failed/);
  assert.equal(f.calls.create, 0);
  assert.equal(f.calls.update, 0);
  f.failAttempt = false;
  await f.save();
  assert.equal(f.calls.create, 1);
});

test("interruption after intent but before create fails closed even on repeated retries", async () => {
  const f = fixture();
  f.local.gmailCreateAttemptedAt = new Date();
  for (let i = 0; i < 2; i++) await assert.rejects(f.save(), /previous Gmail save is still unconfirmed/);
  assert.equal(f.calls.create, 0);
  assert.equal(f.calls.update, 0);
});

test("delayed Gmail visibility never authorizes a second create", async () => {
  const f = fixture();
  f.failPersist = true;
  await assert.rejects(f.save());
  const hidden = f.remote.get("remote-1")!;
  f.remote.clear();
  f.failPersist = false;
  await assert.rejects(f.save(), /still unconfirmed/);
  f.remote.set("remote-1", hidden);
  await f.save();
  assert.equal(f.calls.create, 1);
});

test("reconciliation traverses every page and ignores unrelated drafts", async () => {
  const f = fixture();
  f.failPersist = true;
  await assert.rejects(f.save());
  const own = f.remote.get("remote-1")!;
  const otherIdentity = gmailDraftIdentity({ ...f.local, userId: "other-owner" });
  f.remote.set("unrelated", { ...own, id: "unrelated", message: { ...own.message, payload: { headers: [
    { name: "X-Sentry-Draft-ID", value: otherIdentity },
    { name: "Message-ID", value: `<${otherIdentity}@drafts.sentry.invalid>` },
  ] } } });
  f.remote.set("wrong-thread", { ...own, id: "wrong-thread", message: { ...own.message, threadId: "different-thread" } });
  const pages: (string | undefined)[] = [];
  f.gmail.list = async ({ pageToken }) => {
    pages.push(pageToken);
    return { data: pageToken
      ? { drafts: [{ id: "remote-1" }] }
      : { drafts: [{ id: "unrelated" }, { id: "wrong-thread" }], nextPageToken: "page-2" } };
  };
  f.failPersist = false;
  await f.save();
  assert.deepEqual(pages, [undefined, "page-2"]);
  assert.equal(f.local.gmailDraftId, "remote-1");
  assert.equal(f.calls.create, 1);
});

test("duplicate identity matches fail safely without changing either remote draft", async () => {
  const f = fixture();
  f.failPersist = true;
  await assert.rejects(f.save());
  f.remote.set("duplicate", { ...f.remote.get("remote-1")!, id: "duplicate" });
  f.failPersist = false;
  await assert.rejects(f.save(), /More than one matching/);
  assert.equal(f.calls.create, 1);
  assert.equal(f.calls.update, 0);
  assert.equal(f.calls.persist, 1);
});

test("failed or incomplete reconciliation cannot fall through to create", async (t) => {
  for (const stage of ["list", "get", "pagination", "missing-id"] as const) {
    await t.test(stage, async () => {
      const f = fixture();
      f.failPersist = true;
      await assert.rejects(f.save());
      if (stage === "list") f.gmail.list = async () => { throw new Error("list unavailable"); };
      if (stage === "get") f.gmail.get = async () => { throw new Error("metadata unavailable"); };
      if (stage === "pagination") f.gmail.list = async () => ({ data: { nextPageToken: "repeated" } });
      if (stage === "missing-id") f.gmail.list = async () => ({ data: { drafts: [{}] } });
      await assert.rejects(f.save());
      assert.equal(f.calls.create, 1);
      assert.equal(f.calls.update, 0);
    });
  }
});

test("existing saved IDs update directly and never recreate a deleted Gmail draft", async () => {
  const f = fixture();
  await f.save();
  await f.save();
  assert.equal(f.calls.list, 0);
  f.remote.clear();
  await assert.rejects(f.save(), /Remote draft missing/);
  assert.equal(f.calls.create, 1);
});

test("draft identity is stable across edits but isolated by owner and draft lifetime", () => {
  const f = fixture();
  const identity = gmailDraftIdentity(f.local);
  assert.match(identity, /^[a-f0-9]{64}$/);
  f.local.content = "new content";
  assert.equal(gmailDraftIdentity(f.local), identity);
  assert.notEqual(gmailDraftIdentity({ ...f.local, userId: "another-owner" }), identity);
  assert.notEqual(gmailDraftIdentity({ ...f.local, id: 13 }), identity);
  assert.notEqual(gmailDraftIdentity({ ...f.local, createdAt: new Date("2026-11-25") }), identity);
});
