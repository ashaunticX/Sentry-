---
name: Gmail OAuth browser context
description: Why Gmail setup must leave embedded previews before starting OAuth, not just before opening Google.
---

Start Gmail authorization in a top-level browser tab, and receive Google's callback in that same browsing context.

**Why:** The user reported Google's generic 403 “you do not have access to this document” while connecting from the embedded preview. Google authorization is not supported inside an iframe. Moving only the Google authorization URL to a popup is insufficient: the state cookie could have been set in the embedded context and be missing or partitioned when the callback arrives at top level. A generic Google 403 does not, by itself, prove a verification or test-user problem.

**How to apply:** When changing Gmail connection flows, preserve the handoff to a same-origin standalone SENTRY page before the authorization request creates its state cookie. Preserve the fixed local setup destination if that tab requires signing in again. Do not bypass Google's consent, verification, test-user restrictions, or Workspace administrator policies.
