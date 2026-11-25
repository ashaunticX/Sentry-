import { test } from "node:test";
import assert from "node:assert/strict";
import {
  completeGmailAuthorization,
  type GmailAuthorizationDependencies,
  type GmailOAuthTokens,
} from "../src/lib/gmail-authorization";
import { GmailAuthorizationError } from "../src/lib/gmail-oauth-errors";

const scopes = [
  "https://www.googleapis.com/auth/gmail.readonly",
  "https://www.googleapis.com/auth/gmail.compose",
].join(" ");
const validTokens: GmailOAuthTokens = {
  access_token: "synthetic-access-token",
  refresh_token: "synthetic-refresh-token",
  scope: scopes,
  expiry_date: 1_900_000_000_000,
};

function fixture() {
  const states = new Map<string, { userId: string; verifier: string; expiresAt: number }>();
  states.set("valid-state", { userId: "owner", verifier: "synthetic-pkce-verifier", expiresAt: Date.now() + 60_000 });
  const saved: { userId: string; email: string; tokens: GmailOAuthTokens }[] = [];
  const onboarding = new Set<string>();
  const calls = { exchange: 0, profile: 0, persist: 0 };
  let exchangeResult: GmailOAuthTokens = { ...validTokens };
  let exchangeError: unknown;
  let email: string | null = "test-mailbox@example.test";
  const dependencies: GmailAuthorizationDependencies = {
    async consumeVerifier(userId, state) {
      const entry = states.get(state);
      if (!entry || entry.userId !== userId || entry.expiresAt <= Date.now()) return null;
      states.delete(state);
      return entry.verifier;
    },
    async exchangeCode(_code, verifier) {
      calls.exchange++;
      assert.equal(verifier, "synthetic-pkce-verifier");
      if (exchangeError) throw exchangeError;
      return { ...exchangeResult };
    },
    async getMailboxAddress(tokens) {
      calls.profile++;
      assert.equal(tokens.access_token, validTokens.access_token);
      return email;
    },
    async persistConnection(userId, address, tokens) {
      calls.persist++;
      saved.push({ userId, email: address, tokens: { ...tokens } });
      onboarding.add(userId);
    },
  };
  return {
    dependencies, states, saved, onboarding, calls,
    set exchangeResult(value: GmailOAuthTokens) { exchangeResult = value; },
    set exchangeError(value: unknown) { exchangeError = value; },
    set email(value: string | null) { email = value; },
  };
}

test("only complete Gmail scopes and both token types can create a connection", async (t) => {
  const cases = [
    { name: "partial scopes", tokens: { ...validTokens, scope: "https://www.googleapis.com/auth/gmail.readonly" } },
    { name: "missing access token", tokens: { ...validTokens, access_token: null } },
    { name: "missing offline refresh token", tokens: { ...validTokens, refresh_token: null } },
  ];
  for (const item of cases) {
    await t.test(item.name, async () => {
      const f = fixture();
      f.exchangeResult = item.tokens;
      await assert.rejects(
        completeGmailAuthorization("owner", "synthetic-code", "valid-state", f.dependencies),
        (error: unknown) => error instanceof GmailAuthorizationError && error.reason === "permissions",
      );
      assert.equal(f.calls.profile, 0);
      assert.equal(f.calls.persist, 0);
      assert.equal(f.saved.length, 0);
      assert.equal(f.onboarding.has("owner"), false);
    });
  }
});

test("expired, replayed, and wrong-user states never exchange a code or save a connection", async (t) => {
  const cases = [
    { name: "expired state", state: "expired-state", userId: "owner", expiresAt: Date.now() - 1 },
    { name: "wrong user", state: "valid-state", userId: "other-user", expiresAt: Date.now() + 60_000 },
  ];
  for (const item of cases) {
    await t.test(item.name, async () => {
      const f = fixture();
      if (item.state !== "valid-state") {
        f.states.set(item.state, { userId: item.userId === "owner" ? item.userId : "owner", verifier: "synthetic-verifier", expiresAt: item.expiresAt });
      }
      await assert.rejects(
        completeGmailAuthorization(item.userId, "synthetic-code", item.state, f.dependencies),
        (error: unknown) => error instanceof GmailAuthorizationError && error.reason === "expired",
      );
      assert.equal(f.calls.exchange, 0);
      assert.equal(f.calls.persist, 0);
      assert.equal(f.saved.length, 0);
      assert.equal(f.onboarding.has(item.userId), false);
    });
  }

  const f = fixture();
  await completeGmailAuthorization("owner", "synthetic-code", "valid-state", f.dependencies);
  await assert.rejects(
    completeGmailAuthorization("owner", "synthetic-code", "valid-state", f.dependencies),
    (error: unknown) => error instanceof GmailAuthorizationError && error.reason === "expired",
  );
  assert.equal(f.calls.exchange, 1);
  assert.equal(f.calls.persist, 1);
  assert.equal(f.saved.length, 1);
});

test("token-exchange failures show only fixed copy and never save tokens or onboarding", async () => {
  const f = fixture();
  f.exchangeError = new Error("provider payload contains synthetic-secret-token");
  await assert.rejects(
    completeGmailAuthorization("owner", "synthetic-code", "valid-state", f.dependencies),
    (error: unknown) => {
      assert.ok(error instanceof GmailAuthorizationError);
      assert.equal(error.reason, "failed");
      assert.ok(!error.message.includes("synthetic-secret-token"));
      return true;
    },
  );
  assert.equal(f.calls.persist, 0);
  assert.equal(f.saved.length, 0);
  assert.equal(f.onboarding.has("owner"), false);
});

test("a missing profile address cannot complete onboarding or persist a connection", async () => {
  const f = fixture();
  f.email = null;
  await assert.rejects(completeGmailAuthorization("owner", "synthetic-code", "valid-state", f.dependencies));
  assert.equal(f.calls.persist, 0);
  assert.equal(f.saved.length, 0);
  assert.equal(f.onboarding.has("owner"), false);
});
