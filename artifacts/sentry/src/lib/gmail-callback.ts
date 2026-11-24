export const GMAIL_CALLBACK_FAILURES = {
  denied: { title: "Gmail access was not granted", body: "Google access was declined or canceled. Nothing was connected. Try again when you are ready, or continue without Gmail." },
  failed: { title: "The connection did not complete", body: "Google returned an error before SENTRY could finish connecting. No new access was saved. Please try again." },
  expired: { title: "That connection link expired", body: "The approval expired or was already used. Start a fresh connection in this browser tab." },
  configuration: { title: "Google connection setup needs attention", body: "Google rejected the app configuration. The app owner must check the Web application client and register the exact callback for this SENTRY address. Repeated sign-in attempts will not fix that setting." },
  blocked: { title: "Google blocked access for this account", body: "Google's app audience, verification requirements, or your Workspace administrator may restrict access. The app owner or your administrator must resolve the restriction; SENTRY cannot bypass it." },
  permissions: { title: "Gmail permissions were incomplete", body: "SENTRY needs read, draft and offline access to finish setup. Reconnect and approve both requested Gmail permissions. SENTRY never sends email." },
} as const;

export type GmailCallbackStatus = keyof typeof GMAIL_CALLBACK_FAILURES | "connected" | null;

export function readGmailCallbackStatus(): GmailCallbackStatus {
  const value = new URLSearchParams(window.location.search).get("gmail");
  return value === "connected" ? value : value && Object.hasOwn(GMAIL_CALLBACK_FAILURES, value) ? value as keyof typeof GMAIL_CALLBACK_FAILURES : null;
}
