import { google } from "googleapis";
import { configuredGmailRedirectUri, gmailConfigurationIssues } from "../src/lib/gmail-configuration";
import { gmailScopes } from "../src/lib/gmail";

// Only fixed diagnostic labels leave this process. Never print response bodies,
// credentials, authorization URLs, headers, state, or the configured callback.
const expected = process.argv.find((arg) => arg.startsWith("--expected-callback="))?.slice("--expected-callback=".length);
console.log(JSON.stringify({
  configurationIssueCodes: gmailConfigurationIssues(undefined, expected).map((issue) => issue.code),
}));
if (process.argv.includes("--probe-google")) {
  const codes = ["redirect_uri_mismatch", "invalid_client", "deleted_client", "invalid_request", "org_internal", "access_denied"] as const;
  try {
    const client = new google.auth.OAuth2(process.env.GOOGLE_CLIENT_ID, undefined, configuredGmailRedirectUri());
    const verifier = await client.generateCodeVerifierAsync();
    let url = client.generateAuthUrl({
      response_type: "code", scope: gmailScopes, access_type: "offline", prompt: "consent",
      state: "diagnostic-no-user-no-consent", code_challenge: verifier.codeChallenge, code_challenge_method: "S256" as never,
    });
    let result = "unknown_no_consent_attempted";
    for (let hop = 0; hop < 5; hop++) {
      const response = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(12_000) });
      const location = response.headers.get("location");
      if (location) {
        const next = new URL(location, url);
        const reported = codes.find((code) => next.searchParams.get("error") === code);
        if (reported) { result = reported; break; }
        if (next.hostname !== "accounts.google.com" || next.protocol !== "https:") {
          result = "redirect_left_google_not_followed"; break;
        }
        url = next.href;
        continue;
      }
      const body = await response.text();
      const reported = codes.find((code) => body.includes(code));
      result = reported ?? (body.includes("identifierId") || body.includes("Sign in") ? "google_sign_in_required_not_verified" : `google_http_${response.status}_not_verified`);
      break;
    }
    console.log(JSON.stringify({ googleAuthorizationProbe: result, mailboxConsentAttempted: false }));
  } catch {
    console.log(JSON.stringify({ googleAuthorizationProbe: "unavailable_no_credentials_logged", mailboxConsentAttempted: false }));
  }
}
