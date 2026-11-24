import { test } from "node:test";
import assert from "node:assert/strict";
import { gmailRedirectUri } from "../src/lib/gmail-config";
import { configuredGmailRedirectUri } from "../src/lib/gmail-configuration";

test("development Gmail uses the current trusted preview callback instead of a shared published callback", () => {
  assert.equal(gmailRedirectUri({
    NODE_ENV: "development",
    REPLIT_DEV_DOMAIN: "test-workspace.example.replit.dev",
    GOOGLE_REDIRECT_URI: "https://published.example/api/gmail/callback",
  }), "https://test-workspace.example.replit.dev/api/gmail/callback");
});

test("production Gmail preserves the configured callback even when a preview hostname exists", () => {
  assert.equal(gmailRedirectUri({
    NODE_ENV: "production",
    REPLIT_DEV_DOMAIN: "test-workspace.example.replit.dev",
    GOOGLE_REDIRECT_URI: "https://published.example/api/gmail/callback",
  }), "https://published.example/api/gmail/callback");
});

test("production Gmail does not substitute the preview callback for missing configuration", () => {
  assert.equal(gmailRedirectUri({
    NODE_ENV: "production",
    REPLIT_DEV_DOMAIN: "test-workspace.example.replit.dev",
  }), undefined);
});

test("local development outside the platform uses its explicit callback", () => {
  assert.equal(gmailRedirectUri({
    NODE_ENV: "development",
    GOOGLE_REDIRECT_URI: "http://localhost:5000/api/gmail/callback",
  }), "http://localhost:5000/api/gmail/callback");
});

test("a preview hostname alone does not override callbacks outside explicit development mode", () => {
  assert.equal(gmailRedirectUri({
    REPLIT_DEV_DOMAIN: "test-workspace.example.replit.dev",
    GOOGLE_REDIRECT_URI: "https://configured.example/api/gmail/callback",
  }), "https://configured.example/api/gmail/callback");
});

test("invalid preview configuration fails explicitly rather than changing the OAuth destination", () => {
  for (const host of [
    "attacker.example", "test.replit.dev@attacker.example",
    "test.replit.dev/path", "test.replit.dev?next=attacker.example",
    "https://test.replit.dev", "test.replit.dev\r\n",
  ]) {
    assert.throws(() => gmailRedirectUri({ NODE_ENV: "development", REPLIT_DEV_DOMAIN: host }),
      /development preview hostname is invalid/);
  }
});

test("shared Gmail configuration uses the preview default when no explicit override exists", () => {
  assert.equal(configuredGmailRedirectUri({
    NODE_ENV: "development",
    REPLIT_DEV_DOMAIN: "test-workspace.example.replit.dev",
    GOOGLE_REDIRECT_URI: "https://published.example/api/gmail/callback",
  }), "https://test-workspace.example.replit.dev/api/gmail/callback");
});

test("explicit development configuration, including an empty value, takes precedence over the preview default", () => {
  const env = {
    NODE_ENV: "development",
    REPLIT_DEV_DOMAIN: "test-workspace.example.replit.dev",
    GOOGLE_REDIRECT_URI_DEVELOPMENT: "https://explicit.example/api/gmail/callback",
  };
  assert.equal(configuredGmailRedirectUri(env), env.GOOGLE_REDIRECT_URI_DEVELOPMENT);
  assert.equal(configuredGmailRedirectUri({ ...env, GOOGLE_REDIRECT_URI_DEVELOPMENT: "" }), "");
});
