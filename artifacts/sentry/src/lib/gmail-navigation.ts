/** Google consent must not run inside an embedded preview or another iframe. */
export function isEmbeddedWindow(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function gmailBrowserSetupUrl(): string {
  const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");
  return `${basePath}/onboarding?gmail=browser`;
}
