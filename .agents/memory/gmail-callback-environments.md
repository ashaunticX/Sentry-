---
name: Gmail callback environments
description: Why callback presence alone cannot establish OAuth or public-launch readiness.
---

Treat Gmail redirect addresses as environment-specific configuration. A callback must match both the current SENTRY origin and the exact Authorized redirect URI registered on the same Google Web application client.

**Why:** The supplied legacy callback was syntactically valid but pointed to a different SENTRY address. Google independently returned `redirect_uri_mismatch`. Correcting the app-side address did not establish that Google Cloud registration had been updated.

**How to apply:** Keep development and production callbacks separate; never silently derive or reuse a development callback for a published app. Diagnose with safe fixed labels rather than dumping credentials, configured URLs or full OAuth requests. A no-consent probe or a Google sign-in page is not evidence of mailbox consent, refresh-token support or public verification.
