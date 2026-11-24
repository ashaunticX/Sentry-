# Gmail connection setup

SENTRY sign-in uses Clerk. This is independent of the per-user Gmail authorization described here.

## Google Cloud configuration

1. Create a Google Cloud project and enable the Gmail API.
2. Configure the OAuth consent screen for your application. During testing, add the Google accounts you want to connect as test users.
3. Create an OAuth client of type **Web application**.
4. Register the exact callback URL: your app's origin followed by `/api/gmail/callback`.
5. Add these values using the project's Secrets tool:
   - `GOOGLE_CLIENT_ID`
   - `GOOGLE_CLIENT_SECRET`
   - `GOOGLE_REDIRECT_URI` — the exact registered callback URL, including HTTPS
   - `TOKEN_ENCRYPTION_KEY` — a cryptographically random value of at least 32 characters, kept stable across restarts and publishes. Do not reuse the session secret.
6. Open Settings in SENTRY, choose Connect Gmail, and approve both requested permissions.

New users are shown a Connect Gmail step immediately after signup. They can approve their own mailbox through Google or choose **Do this later**, which is saved to their SENTRY account. Skipping does not grant mailbox access or start processing. They can connect later from Settings. Returning users who have already connected or skipped go straight to the dashboard.

If Google consent is canceled, fails, or expires during signup, SENTRY returns to the onboarding page with a retry option. Connections started later from Settings return to Settings.

The development preview and published app have different origins. Register the appropriate callback for each, and configure `GOOGLE_REDIRECT_URI` for the environment in which you are connecting.

### Connecting from an embedded preview

Google consent must run in a regular browser tab, not inside an iframe. In an embedded preview, SENTRY's Connect Gmail control opens SENTRY onboarding in a new tab first. Sign in there if necessary, then choose Connect your Gmail. The authorization request and state cookie are created in that top-level tab, where the Google callback returns. This avoids mixing preview-frame cookies with top-level OAuth cookies. Standalone app visitors continue directly to Google in their current tab.

This browser-context correction does not bypass Google's consent screen, verification requirements, test-user restrictions, or Workspace administrator policies. A Google-hosted 403 needs its exact domain/path and any specific OAuth error code to diagnose; do not assume a generic “access to this document” message means the app has failed verification.

Before making this available publicly, complete Google's OAuth verification requirements for Gmail scopes, including any applicable security assessment. A testing-mode consent screen is not production approval.

## Permissions and safety

- `gmail.readonly` reads messages and metadata.
- `gmail.compose` creates and updates drafts. Google bundles send permission with this scope, but SENTRY does **not** implement a send endpoint or call Gmail's send APIs.
- SENTRY does not mark messages read, delete or archive messages, or modify labels.
- Processing is manual; automatic processing is disabled and cannot be enabled in this release.
- Existing unread messages are deduplicated per user and Gmail message ID.
- Local draft deletion and privacy cleanup do not delete drafts already in Gmail.
- Always review generated replies, especially facts, dates, names, and any proposed commitments, before sending them yourself in Gmail.

## Data and credential protection

OAuth tokens are stored with AES-256-GCM encryption with user-bound authenticated data. Changing the encryption key makes existing connections unreadable; disconnect and reconnect them if the key must change.

Email bodies are converted to inert plain text. Email content is treated as untrusted data in AI prompts. AI output is validated before being saved. Do not assume prompt injection is completely eliminated; the AI has no tools, cross-mailbox access, or ability to send email.

AI processing uses the Replit-managed OpenAI integration. No builder-provided OpenAI key is needed. AI calls occur only on the server. User email content is sent to that AI provider when the user processes mail or generates a reply.

## Verification status

Local unit tests cover multipart parsing, inert HTML conversion, draft MIME construction, input bounds and schema ownership constraints. The full workspace typecheck passed. OpenAI classification and summarization were verified with a synthetic email. App startup, public preview rendering, unauthenticated API rejection and cross-origin write rejection were checked separately. Real Google authorization, refresh, reading mail, AI processing of a live Gmail message, and Gmail draft writes require a configured Google OAuth application and an authorized account; they must not be described as verified before that live check.
