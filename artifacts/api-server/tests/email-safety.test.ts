import { test } from "node:test";
import assert from "node:assert/strict";
import { parseMessage, rawReply, missingGmailConfiguration } from "../src/lib/gmail";
import { preferences } from "../src/lib/preferences";
import { GetEmailParams, UpdateDraftBody, UpdateSettingsBody } from "@workspace/api-zod";

const b64 = (s: string) => Buffer.from(s).toString("base64url");

test("multipart message uses plain text and preserves attachment metadata", () => {
  const email = parseMessage({
    id: "message-test", threadId: "thread-test", internalDate: "1795505558000", labelIds: ["UNREAD"],
    payload: { mimeType: "multipart/mixed", headers: [
      { name: "From", value: '"Admissions Team" <admissions@example.org>' },
      { name: "Subject", value: "Application deadline" },
      { name: "To", value: "reader@example.org" },
    ], parts: [
      { mimeType: "multipart/alternative", parts: [
        { mimeType: "text/plain", body: { data: b64("Please reply by Friday.") } },
        { mimeType: "text/html", body: { data: b64("<p>Please reply by Friday.</p>") } },
      ] },
      { filename: "guide.pdf", mimeType: "application/pdf", body: { size: 12345, attachmentId: "test" } },
    ] },
  });
  assert.equal(email.body, "Please reply by Friday.");
  assert.equal(email.sender, "Admissions Team");
  assert.equal(email.senderEmail, "admissions@example.org");
  assert.equal(email.isUnread, true);
  assert.equal(email.attachments[0]?.filename, "guide.pdf");
  assert.equal(email.receivedAt.getTime(), 1795505558000);
});

test("HTML-only email becomes inert plain text, not executable HTML", () => {
  const email = parseMessage({ payload: { mimeType: "text/html", body: { data: b64('<p>Hello <strong>reader</strong></p><script>alert("x")</script><img src="https://tracking.example/pixel">') } } });
  assert.ok(email.body.includes("Hello"));
  assert.ok(!email.body.includes("<script>"));
  assert.ok(!email.body.includes("<img"));
  assert.equal(email.isUnread, false);
});

test("draft MIME has only intended recipient and a safe encoded subject", () => {
  const raw = rawReply({ senderEmail: "sender@example.org", subject: "Question\r\nBcc: injected@example.org", messageHeaderId: "<id@example.org>\r\n" }, "Hello,\nThank you.");
  const mime = Buffer.from(raw, "base64url").toString();
  assert.ok(mime.startsWith("To: sender@example.org\r\n"));
  assert.ok(!mime.includes("\r\nBcc:"));
  assert.ok(mime.includes("In-Reply-To: <id@example.org>"));
  assert.ok(mime.includes("Content-Transfer-Encoding: base64"));
});

test("unsafe reply addresses cannot inject MIME recipients", () => {
  assert.throws(() => rawReply({ senderEmail: "a@example.org,other@example.org", subject: "Hi", messageHeaderId: "" }, "Reply"));
});

test("preference defaults disable automatic processing and bound input", () => {
  const prefs = preferences({}, "Reader");
  assert.equal(prefs.automaticProcessing, false);
  assert.equal(prefs.name, "Reader");
  assert.equal(prefs.defaultTone, "Professional");
  assert.equal(UpdateSettingsBody.safeParse({ ...prefs, batchLimit: 51 }).success, false);
  assert.equal(UpdateSettingsBody.safeParse({ ...prefs, model: "arbitrary-model" }).success, false);
  assert.equal(UpdateDraftBody.safeParse({ content: "" }).success, false);
  assert.equal(GetEmailParams.safeParse({ id: "not-a-number" }).success, false);
});

test("Gmail setup readiness returns names, never configuration values", () => {
  const missing = missingGmailConfiguration();
  assert.ok(Array.isArray(missing));
  assert.ok(missing.every((entry) => /^[A-Z_]+/.test(entry)));
});
