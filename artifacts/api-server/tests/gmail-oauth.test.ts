import { test } from "node:test";
import assert from "node:assert/strict";
import type { Request } from "express";
import { configuredGmailRedirectUri, expectedGmailCallback, gmailConfigurationIssues } from "../src/lib/gmail-configuration";
import { gmailFailureReason, GmailAuthorizationError, validGmailStateCookie } from "../src/lib/gmail-oauth-errors";
import { hash } from "../src/lib/crypto";

const callback = "https://sentry.example/api/gmail/callback";
const fixture = {
  NODE_ENV: "development",
  GOOGLE_CLIENT_ID: "123456789-unit-test.apps.googleusercontent.com",
  GOOGLE_CLIENT_SECRET: "synthetic-client-secret-not-a-credential",
  GOOGLE_REDIRECT_URI: callback,
  TOKEN_ENCRYPTION_KEY: "synthetic-unit-test-key-at-least-32-bytes",
};

test("valid web configuration matches its exact callback", () => {
  assert.deepEqual(gmailConfigurationIssues(fixture, callback), []);
});

test("callback mismatches are stopped and diagnostics never echo stored values", () => {
  const env = { ...fixture, GOOGLE_REDIRECT_URI: "https://other.example/api/gmail/callback" };
  const issues = gmailConfigurationIssues(env, callback);
  assert.ok(issues.some((issue) => issue.code === "redirect_uri_mismatch"));
  const output = JSON.stringify(issues);
  for (const value of [env.GOOGLE_REDIRECT_URI, env.GOOGLE_CLIENT_ID, env.GOOGLE_CLIENT_SECRET, env.TOKEN_ENCRYPTION_KEY]) {
    assert.ok(!output.includes(value));
  }
});

test("development and production callbacks do not bleed across environments", () => {
  const env = { ...fixture, GOOGLE_REDIRECT_URI_DEVELOPMENT: callback, GOOGLE_REDIRECT_URI_PRODUCTION: "https://published.example/api/gmail/callback" };
  assert.equal(configuredGmailRedirectUri(env), callback);
  assert.equal(configuredGmailRedirectUri({ ...env, NODE_ENV: "production" }), env.GOOGLE_REDIRECT_URI_PRODUCTION);
  assert.equal(configuredGmailRedirectUri({ ...fixture, NODE_ENV: "production" }), callback);
});

for (const [index, invalid] of [
  "not-a-url",
  "https://sentry.example/api/gmail/callback/",
  "https://sentry.example/api/gmail/callback?code=bad",
  "https://sentry.example/api/gmail/callback#token",
  "https://user:password@sentry.example/api/gmail/callback",
  "http://sentry.example/api/gmail/callback",
  " https://sentry.example/api/gmail/callback ",
  "https://sentry.example/settings",
].entries()) {
  test(`invalid callback form ${index + 1} is rejected`, () => {
    assert.ok(gmailConfigurationIssues({ ...fixture, GOOGLE_REDIRECT_URI: invalid }).some((issue) => issue.code === "redirect_uri_invalid"));
  });
}

test("production refuses preview callbacks and insecure local callbacks", () => {
  assert.ok(gmailConfigurationIssues({ ...fixture, NODE_ENV: "production", GOOGLE_REDIRECT_URI: "https://workspace.replit.dev/api/gmail/callback" }).some((issue) => issue.code === "production_uses_preview"));
  assert.ok(gmailConfigurationIssues({ ...fixture, NODE_ENV: "production", GOOGLE_REDIRECT_URI: "http://localhost/api/gmail/callback" }).some((issue) => issue.code === "redirect_uri_invalid"));
  assert.deepEqual(gmailConfigurationIssues({ ...fixture, GOOGLE_REDIRECT_URI: "http://localhost:8080/api/gmail/callback" }), []);
});

test("missing and malformed credentials get fixed messages, not secret values", () => {
  assert.equal(gmailConfigurationIssues({}).length, 4);
  assert.ok(gmailConfigurationIssues({ ...fixture, GOOGLE_CLIENT_ID: '"invalid pasted client"' }).some((issue) => issue.code === "client_id_invalid"));
  assert.ok(gmailConfigurationIssues({ ...fixture, GOOGLE_CLIENT_SECRET: '"quoted-secret"' }).some((issue) => issue.code === "client_secret_invalid"));
  assert.ok(gmailConfigurationIssues({ ...fixture, TOKEN_ENCRYPTION_KEY: "short" }).some((issue) => issue.code === "encryption_key_short"));
});

test("expected callback uses only the public proxy host and the fixed callback path", () => {
  const req = { headers: { host: "localhost:8080", "x-forwarded-host": "sentry.example, proxy.internal" }, protocol: "http" } as unknown as Request;
  assert.equal(expectedGmailCallback(req), callback);
  assert.equal(expectedGmailCallback({ headers: { host: "bad.example/path" }, protocol: "https" } as unknown as Request), null);
});

test("state cookie comparison rejects tampered, missing, array and multibyte values safely", () => {
  const state = "a".repeat(43);
  assert.equal(validGmailStateCookie(state, hash(state)), true);
  assert.equal(validGmailStateCookie("b".repeat(43), hash(state)), false);
  for (const cookie of [undefined, "", "é".repeat(64), ["a"], "f".repeat(63)]) {
    assert.equal(validGmailStateCookie(state, cookie), false);
  }
  for (const stateValue of [undefined, "", "too-short", ["a"], "a".repeat(44)]) {
    assert.equal(validGmailStateCookie(stateValue, hash(state)), false);
  }
});

test("Google failures are reduced to safe actionable categories", () => {
  for (const code of ["invalid_request", "redirect_uri_mismatch", "invalid_client", "deleted_client"]) {
    assert.equal(gmailFailureReason(code), "configuration");
    assert.equal(gmailFailureReason({ response: { data: { error: code } } }), "configuration");
  }
  assert.equal(gmailFailureReason("admin_policy_enforced"), "blocked");
  assert.equal(gmailFailureReason("access_denied"), "denied");
  assert.equal(gmailFailureReason({ response: { data: { error: "invalid_grant" } } }), "expired");
  assert.equal(gmailFailureReason(new GmailAuthorizationError("permissions", "Safe message")), "permissions");
  assert.equal(gmailFailureReason({ message: "raw token MUST NEVER be shown", response: { data: { error: { message: "provider details" } } } }), "failed");
});
