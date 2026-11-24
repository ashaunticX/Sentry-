import { timingSafeEqual } from "node:crypto";
import { hash } from "./crypto";
import { AppError } from "./errors";

export type GmailFailureReason = "expired" | "permissions" | "configuration" | "blocked" | "denied" | "failed";

export class GmailAuthorizationError extends AppError {
  constructor(public reason: GmailFailureReason, message: string) { super(400, message); }
}

export function validGmailStateCookie(state: unknown, cookie: unknown): state is string {
  return typeof state === "string" && /^[A-Za-z0-9_-]{43}$/.test(state) &&
    typeof cookie === "string" && /^[a-f0-9]{64}$/.test(cookie) &&
    timingSafeEqual(Buffer.from(cookie, "hex"), Buffer.from(hash(state), "hex"));
}

/** Allowlisted categories only; never echo Google's raw descriptions or payload. */
export function gmailFailureReason(error: unknown): GmailFailureReason {
  if (error instanceof GmailAuthorizationError) return error.reason;
  const candidate = typeof error === "string" ? error :
    (error as { response?: { data?: { error?: unknown } } })?.response?.data?.error;
  switch (candidate) {
    case "access_denied": return "denied";
    case "invalid_grant": return "expired";
    case "redirect_uri_mismatch":
    case "invalid_client":
    case "deleted_client":
    case "invalid_request": return "configuration";
    case "org_internal":
    case "admin_policy_enforced":
    case "access_blocked": return "blocked";
    default: return "failed";
  }
}
