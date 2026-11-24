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
   - `GOOGLE_REDIRECT_URI` — legacy fallback for the exact registered callback URL, including HTTPS. Prefer the explicit per-environment non-secret URL settings below.
   - `TOKEN_ENCRYPTION_KEY` — a cryptographically random value of at least 32 characters, kept stable across restarts and publishes. Do not reuse the session secret.
6. Open Settings in SENTRY, choose Connect Gmail, and approve both requested permissions.

New users are shown a Connect Gmail step immediately after signup. They can approve their own mailbox through Google or choose **Do this later**, which is saved to their SENTRY account. Skipping does not grant mailbox access or start processing. They can connect later from Settings. Returning users who have already connected or skipped go straight to the dashboard.

If Google consent is canceled, fails, or expires during signup, SENTRY returns to the onboarding page with a retry option. Connections started later from Settings return to Settings.

The development preview and published app have different origins. Register the appropriate callback for each and configure them separately:

| Setting | Environment | Value |
| --- | --- | --- |
| `GOOGLE_REDIRECT_URI_DEVELOPMENT` | Development | The current preview's HTTPS origin followed by `/api/gmail/callback` |
| `GOOGLE_REDIRECT_URI_PRODUCTION` | Production | The actual published HTTPS origin followed by `/api/gmail/callback` |

These callback addresses are not credentials; environment settings are appropriate. The environment-specific setting takes precedence over the legacy `GOOGLE_REDIRECT_URI` secret. An empty explicit setting fails closed rather than silently falling back. Never copy the development override into production. In production, the app rejects `.replit.dev` callbacks. Register both exact addresses on the same Google Web application client, or use separate credential pairs and clients scoped to each environment. Client ID, client secret and redirect URI must belong to the same client.

Before generating state or an authorization URL, the server checks credential formats, HTTPS, the exact callback path, unwanted query/fragment/credentials, and whether the configured callback matches the current public app address. Session readiness reports missing **or invalid** configuration. The optional **App owner setup details** show the expected current callback and fixed safe messages—not stored credential values or the configured incorrect URL.

### Diagnosing “this app sends invalid request”

That headline is not a diagnosis. In this project, a no-consent request to Google's authorization endpoint confirmed **`redirect_uri_mismatch`**, and local validation also found that the saved callback did not match the current SENTRY address. The development override was corrected. Registration of that same URL in Google Cloud is an independent requirement; the app cannot change Google's client settings.

1. Open [Google Auth Platform → Clients](https://console.cloud.google.com/auth/clients), select the **same Web application client** whose ID is configured in SENTRY, and edit **Authorized redirect URIs**.
2. Add the exact callback shown in SENTRY's setup details. Do not add only the origin, use the JavaScript origins field, append a trailing slash, or use `/onboarding` or `/settings`.
3. Save the client. Google configuration updates can take time to propagate. If the error remains, confirm that you edited the matching client, not another project/client.
4. If the client ID/secret pair is incorrect, replace it only through the secure Secrets flow. Do not paste keys, full OAuth URLs, Google error-page details containing request parameters, authorization codes or tokens into chat/logs.

The safe local diagnostic command is:

```sh
pnpm --filter @workspace/api-server exec tsx scripts/diagnose-gmail.ts --expected-callback=https://YOUR-APP-ORIGIN/api/gmail/callback --probe-google
```

The example origin is a placeholder, not a suggested configuration. The script prints only fixed issue/error labels; it never prints configured credentials, callback values, raw response bodies, authorization URLs or state. The optional Google probe does not sign in, approve consent, read messages or obtain tokens. Reaching a Google sign-in page is **not** proof of consent, refresh-token support, mailbox access or public verification.

### Connecting from an embedded preview

Google consent must run in a regular browser tab, not inside an iframe. In an embedded preview, SENTRY's Connect Gmail control opens SENTRY onboarding in a new tab first. Sign in there if necessary, then choose Connect your Gmail. The authorization request and state cookie are created in that top-level tab, where the Google callback returns. This avoids mixing preview-frame cookies with top-level OAuth cookies. Standalone app visitors continue directly to Google in their current tab.

This browser-context correction does not bypass Google's consent screen, verification requirements, test-user restrictions, or Workspace administrator policies. A Google-hosted 403 needs its exact domain/path and any specific OAuth error code to diagnose; do not assume a generic “access to this document” message means the app has failed verification.

Before making this available publicly, complete Google's OAuth verification requirements for Gmail scopes, including any applicable security assessment. A testing-mode consent screen is not production approval.

### Public launch checklist and current boundaries

- **Publish and retrieve the real production address.** There is currently no published deployment confirmed. Use deployment metadata after the owner publishes; do not infer a `.replit.app` hostname from the development URL.
- **Configure the production callback and credentials** in the production environment and register the exact HTTPS callback on the matching Google Web application client. Confirm production publishing visibility allows the intended users to reach the app.
- **Enable the Gmail API** in the project owning that OAuth client.
- **Set an appropriate external audience.** Testing access is limited to explicitly allowed test users; an internal audience is limited to its Workspace organization. Neither establishes access for arbitrary Gmail users.
- **Complete branding/domain and OAuth verification.** Provide a publicly accessible homepage describing the product, a privacy policy covering Gmail data and the actual AI-provider disclosure, verified domain ownership where required, accurate support/contact information and the required demonstration and scope justifications. Do not invent legal/operator details.
- **Plan restricted-scope review and security assessment.** Both `gmail.readonly` and `gmail.compose` are restricted scopes. SENTRY stores/transmits Gmail data on servers, so Google's security-assessment requirements must be resolved with Google, including any applicable exception. Google approval is not something app code can grant.
- **Confirm live consent separately.** A fresh eligible user's successful Google consent, refresh, profile lookup and account-isolated return must be verified before claiming it works publicly. The separate real-test-mailbox task owns broader read/analyze/draft checks.

Official references: [Gmail API scopes and security-assessment requirements](https://developers.google.com/workspace/gmail/api/auth/scopes), [Restricted-scope verification](https://developers.google.com/identity/protocols/oauth2/production-readiness/restricted-scope-verification), [Google authorization errors](https://developers.google.com/identity/protocols/oauth2/web-server#authorization-errors).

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

Local unit tests cover multipart parsing, inert HTML conversion, draft MIME construction, input bounds, schema ownership, callback validation, environment separation, safe diagnostic output, state-cookie tampering and safe Google failure categories. OpenAI classification and summarization were verified with a synthetic email. Real Google authorization, refresh, reading mail, AI processing of a live Gmail message, and Gmail draft writes require a configured Google OAuth application and an authorized account; they must not be described as verified before that live check. Google Cloud registration and public approval remain separate from local configuration validation.
