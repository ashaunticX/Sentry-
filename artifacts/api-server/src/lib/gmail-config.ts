import { AppError } from "./errors";

export function gmailRedirectUri(env: NodeJS.ProcessEnv = process.env): string | undefined {
  // The platform-provided hostname is trusted configuration, unlike request headers.
  // Never use this preview hostname for a production OAuth exchange.
  if (env.NODE_ENV === "development" && env.REPLIT_DEV_DOMAIN) {
    const host = env.REPLIT_DEV_DOMAIN;
    if (host !== host.trim() || !/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+replit\.dev$/i.test(host)) {
      throw new AppError(503, "The development preview hostname is invalid. Gmail connection cannot start.");
    }
    return `https://${host}/api/gmail/callback`;
  }
  return env.GOOGLE_REDIRECT_URI;
}
