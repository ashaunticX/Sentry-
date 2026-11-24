import type { Request } from "express";
import { getClerkProxyHost } from "../middlewares/clerkProxyMiddleware";
import { gmailRedirectUri } from "./gmail-config";

export interface GmailConfigurationIssue {
  code: string;
  message: string;
}

export function configuredGmailRedirectUri(env: NodeJS.ProcessEnv = process.env): string {
  return (env.NODE_ENV === "production" ? env.GOOGLE_REDIRECT_URI_PRODUCTION : env.GOOGLE_REDIRECT_URI_DEVELOPMENT)
    ?? gmailRedirectUri(env) ?? "";
}

/** Fixed messages only: never return configured credentials or the configured URL. */
export function gmailConfigurationIssues(
  env: NodeJS.ProcessEnv = process.env,
  expectedRedirectUri?: string,
): GmailConfigurationIssue[] {
  const issues: GmailConfigurationIssue[] = [];
  const add = (code: string, message: string) => issues.push({ code, message });
  const clientId = env.GOOGLE_CLIENT_ID || "";
  const secret = env.GOOGLE_CLIENT_SECRET || "";
  const redirect = configuredGmailRedirectUri(env);
  const encryptionKey = env.TOKEN_ENCRYPTION_KEY || "";
  if (!clientId) add("client_id_missing", "GOOGLE_CLIENT_ID is missing. Use the Web application OAuth client ID from Google Cloud.");
  else if (!/^[A-Za-z0-9._-]+\.apps\.googleusercontent\.com$/.test(clientId)) {
    add("client_id_invalid", "GOOGLE_CLIENT_ID is not a Google OAuth client ID. Copy the Web application client ID, without quotes or spaces; do not use an API key or client secret.");
  }
  if (!secret) add("client_secret_missing", "GOOGLE_CLIENT_SECRET is missing. Use the secret belonging to the same Web application OAuth client.");
  else if (/\s/.test(secret) || /^["']|["']$/.test(secret)) {
    add("client_secret_invalid", "GOOGLE_CLIENT_SECRET contains spaces or surrounding quotes. Save the unquoted client secret for the same Web application client.");
  }
  if (!redirect) add("redirect_uri_missing", "GOOGLE_REDIRECT_URI is missing. Set the exact callback shown below and register it in Google Cloud.");
  else {
    try {
      const url = new URL(redirect);
      const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
      if (redirect !== redirect.trim() || url.username || url.password ||
          url.search || url.hash || url.pathname !== "/api/gmail/callback" ||
          (url.protocol !== "https:" && !(loopback && url.protocol === "http:" && env.NODE_ENV !== "production"))) {
        add("redirect_uri_invalid", "GOOGLE_REDIRECT_URI must be an exact HTTPS URL ending in /api/gmail/callback, without quotes, spaces, credentials, query parameters or a trailing slash.");
      } else if (expectedRedirectUri && redirect !== expectedRedirectUri) {
        add("redirect_uri_mismatch", "GOOGLE_REDIRECT_URI does not match this SENTRY address. Save the callback shown below for this environment and add that exact URL to the client's Authorized redirect URIs in Google Cloud.");
      }
      if (env.NODE_ENV === "production" && url.hostname.endsWith(".replit.dev")) {
        add("production_uses_preview", "GOOGLE_REDIRECT_URI still points to a development preview. Production must use the published SENTRY callback, registered separately in Google Cloud.");
      }
    } catch {
      add("redirect_uri_invalid", "GOOGLE_REDIRECT_URI is not a valid callback URL. Set the exact HTTPS callback shown below.");
    }
  }
  if (!encryptionKey) add("encryption_key_missing", "TOKEN_ENCRYPTION_KEY is missing. The app owner must configure stable token encryption.");
  else if (Buffer.byteLength(encryptionKey) < 32) add("encryption_key_short", "TOKEN_ENCRYPTION_KEY must contain at least 32 bytes. Keep the existing key stable after mailboxes are connected.");
  return issues;
}

/** An expected local callback, not a replacement for the explicitly registered secret. */
export function expectedGmailCallback(req: Request): string | null {
  const host = getClerkProxyHost(req);
  if (!host) return null;
  try {
    const url = new URL(`https://${host}`);
    if (url.host !== host || url.username || url.password) return null;
    if (["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) && req.protocol === "http") {
      url.protocol = "http:";
    }
    url.pathname = "/api/gmail/callback";
    return url.href;
  } catch { return null; }
}
