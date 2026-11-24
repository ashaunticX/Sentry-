import { test } from "node:test";
import assert from "node:assert/strict";
import { getTableConfig } from "drizzle-orm/pg-core";
import { emailsTable, draftsTable, gmailConnectionsTable, oauthStatesTable } from "@workspace/db";

test("every private entity has a required user foreign key", () => {
  for (const table of [emailsTable, draftsTable, gmailConnectionsTable, oauthStatesTable]) {
    const config = getTableConfig(table);
    const owner = config.columns.find((column) => column.name === "user_id");
    assert.ok(owner?.notNull, `${config.name} requires a user`);
    assert.ok(config.foreignKeys.some((fk) => fk.reference().columns.some((c) => c.name === "user_id")));
  }
});
test("deduplication and priority constraints are declared in the email schema", () => {
  const config = getTableConfig(emailsTable);
  assert.ok(config.indexes.some((idx) => idx.config.unique && idx.config.name === "sentry_email_user_message_idx"));
  assert.ok(config.checks.some((constraint) => constraint.name === "sentry_priority_range"));
});
test("one local reply per user and email prevents duplicate Gmail drafts", () => {
  const config = getTableConfig(draftsTable);
  assert.ok(config.indexes.some((idx) => idx.config.unique && idx.config.name === "sentry_draft_user_email_idx"));
});
