import { AppError } from "./errors";
import { GmailAuthorizationError, gmailFailureReason } from "./gmail-oauth-errors";

export interface GmailOAuthTokens {
  access_token?: string | null;
  refresh_token?: string | null;
  scope?: string | null;
  expiry_date?: number | null;
}

export interface GmailAuthorizationDependencies {
  /** Atomically consume the state for this user, returning its verifier or null. */
  consumeVerifier(userId: string, state: string): Promise<string | null>;
  exchangeCode(code: string, verifier: string): Promise<GmailOAuthTokens>;
  getMailboxAddress(tokens: GmailOAuthTokens): Promise<string | null>;
  /** Persist both the encrypted connection and onboarding completion atomically. */
  persistConnection(userId: string, email: string, tokens: GmailOAuthTokens): Promise<void>;
}

const failureCopy: Record<ReturnType<typeof gmailFailureReason>, string> = {
  expired: "Gmail authorization expired or was already used. Connect Gmail again.",
  permissions: "Google did not grant all Gmail permissions and offline access. Reconnect and allow both requested permissions.",
  configuration: "Google could not validate the Gmail connection settings. Contact the app owner.",
  blocked: "Google or your organization blocked this Gmail connection.",
  denied: "Gmail access was not granted.",
  failed: "Google could not complete Gmail authorization. Please try connecting again.",
};

function safeFailure(error: unknown): GmailAuthorizationError {
  const reason = gmailFailureReason(error);
  return new GmailAuthorizationError(reason, failureCopy[reason]);
}

export async function completeGmailAuthorization(
  userId: string,
  code: string,
  state: string,
  dependencies: GmailAuthorizationDependencies,
): Promise<void> {
  const verifier = await dependencies.consumeVerifier(userId, state);
  if (!verifier) {
    throw new GmailAuthorizationError("expired", failureCopy.expired);
  }

  let tokens: GmailOAuthTokens;
  try {
    tokens = await dependencies.exchangeCode(code, verifier);
  } catch (error) {
    throw safeFailure(error);
  }

  const grantedScopes = new Set((tokens.scope || "").split(/\s+/).filter(Boolean));
  if (
    !tokens.access_token ||
    !tokens.refresh_token ||
    !["https://www.googleapis.com/auth/gmail.readonly", "https://www.googleapis.com/auth/gmail.compose"]
      .every((scope) => grantedScopes.has(scope))
  ) {
    throw new GmailAuthorizationError("permissions", failureCopy.permissions);
  }

  let email: string | null;
  try {
    email = await dependencies.getMailboxAddress(tokens);
  } catch (error) {
    throw safeFailure(error);
  }
  if (!email) {
    throw new AppError(502, "Google did not return an account email.");
  }

  await dependencies.persistConnection(userId, email, tokens);
}
