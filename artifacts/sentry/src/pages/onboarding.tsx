import { useState } from "react";
import { useLocation } from "wouter";
import { useClerk } from "@clerk/react";
import { useQueryClient } from "@tanstack/react-query";
import { useGetSession, getGetSessionQueryKey, useConnectGmail, useSkipGmailOnboarding } from "@workspace/api-client-react";
import { AlertTriangle, ArrowRight, CheckCircle2, ExternalLink, Eye, KeyRound, Loader2, LogOut, MailX, PenLine, RotateCw, ShieldCheck, Hand } from "lucide-react";
import { Wordmark, SkeletonBlock } from "@/components/sentry/bits";
import { Button } from "@/components/ui/button";
import { errorMessage } from "@/lib/format";
import { usePageMeta } from "@/lib/workspace";
import { cn } from "@/lib/utils";
import { gmailBrowserSetupUrl, isEmbeddedWindow } from "@/lib/gmail-navigation";

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

type CallbackStatus = "connected" | "denied" | "failed" | "expired" | null;

function readStatus(): CallbackStatus {
  const v = new URLSearchParams(window.location.search).get("gmail");
  return v === "connected" || v === "denied" || v === "failed" || v === "expired" ? v : null;
}

const CALLBACK_COPY: Record<Exclude<CallbackStatus, null | "connected">, { title: string; body: string }> = {
  denied: { title: "Gmail access was not granted", body: "You declined or closed the Google permission screen. Nothing was connected. You can try again when you are ready, or continue without Gmail." },
  failed: { title: "The connection did not complete", body: "Google returned an error before SENTRY could finish connecting. No access was saved. Please try again." },
  expired: { title: "That connection link expired", body: "The approval took too long or was opened twice. Start a fresh connection to continue." },
};

const PROMISES = [
  { icon: Eye, tone: "text-primary bg-primary/10", title: "Reads to rank and summarize", body: "SENTRY reads messages only when you press Process on the dashboard." },
  { icon: PenLine, tone: "text-signal bg-signal/10", title: "Drafts, never sends", body: "Replies are saved as Gmail drafts. You review and send them yourself." },
  { icon: Hand, tone: "text-success bg-success/10", title: "Nothing runs on its own", body: "Connecting does not start processing, so no surprise usage or reading." },
];

export default function OnboardingPage() {
  usePageMeta("Connect Gmail", "Connect your Gmail account to SENTRY. You approve access, and SENTRY never sends email for you.");
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();
  const { signOut } = useClerk();
  const [callback, setCallback] = useState<CallbackStatus>(() => readStatus());
  const [actionError, setActionError] = useState<string | null>(null);
  const [finishing, setFinishing] = useState(false);

  const session = useGetSession({ query: { queryKey: getGetSessionQueryKey(), staleTime: 0, refetchOnMount: "always", refetchOnWindowFocus: true } });
  const connect = useConnectGmail();
  const skip = useSkipGmailOnboarding();

  const s = session.data;
  const setupMissing = !!s && !s.gmailConfigured;
  const busy = connect.isPending || skip.isPending || finishing;
  const connected = !!s?.gmailConnected;
  const openInBrowser = isEmbeddedWindow();
  const browserHandoff = new URLSearchParams(window.location.search).get("gmail") === "browser";

  const clearCallback = () => {
    setCallback(null);
    if (window.location.search) window.history.replaceState(null, "", window.location.pathname);
  };

  const handleConnect = () => {
    if (isEmbeddedWindow()) {
      setActionError("Open Gmail setup in a new browser tab to continue to Google.");
      return;
    }
    setActionError(null);
    connect.mutate(undefined, {
      onSuccess: (r) => window.location.assign(r.url),
      onError: (e) => setActionError(errorMessage(e, "Could not start the Google connection. Please try again.")),
    });
  };

  const goDashboard = async () => {
    setActionError(null);
    setFinishing(true);
    try {
      await queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey() });
      navigate("/overview");
    } catch (e) {
      setActionError(errorMessage(e, "Could not confirm your account status. Please retry."));
    } finally {
      setFinishing(false);
    }
  };

  const handleSkip = () => {
    setActionError(null);
    skip.mutate(undefined, {
      onSuccess: () => { void goDashboard(); },
      onError: (e) => setActionError(errorMessage(e, "Could not save your choice. Please try again.")),
    });
  };

  const handleSignOut = () => { void signOut({ redirectUrl: basePath || "/" }); };

  const failure = callback && callback !== "connected" ? CALLBACK_COPY[callback] : null;
  const claimedButMissing = callback === "connected" && s && !connected;

  return (
    <div className="min-h-[100dvh] bg-background noise relative overflow-hidden">
      <div className="absolute inset-0 grid-glow pointer-events-none" />
      <header className="relative flex items-center justify-between px-5 md:px-10 py-5">
        <Wordmark />
        <div className="flex items-center gap-3">
          <span className="hidden sm:inline mono-label" data-testid="text-step">Step 2 of 2</span>
          <Button variant="ghost" size="sm" onClick={handleSignOut} data-testid="button-sign-out">
            <LogOut className="h-3.5 w-3.5 mr-1.5" /> Sign out
          </Button>
        </div>
      </header>

      <main className="relative mx-auto max-w-5xl px-5 md:px-10 pb-16 pt-4 md:pt-10">
        {session.isLoading ? (
          <div className="grid gap-8 lg:grid-cols-[1.1fr_1fr]" data-testid="state-loading">
            <div className="space-y-4">
              <SkeletonBlock className="h-3 w-32" />
              <SkeletonBlock className="h-10 w-4/5" />
              <SkeletonBlock className="h-4 w-full" />
              <SkeletonBlock className="h-4 w-2/3" />
              <SkeletonBlock className="h-11 w-56 mt-6" />
            </div>
            <SkeletonBlock className="h-72" />
          </div>
        ) : session.isError || !s ? (
          <div className="surface max-w-lg mx-auto px-6 py-12 text-center rise" data-testid="state-error">
            <AlertTriangle className="h-6 w-6 text-destructive mx-auto mb-3" />
            <h1 className="font-medium">We could not load your account</h1>
            <p className="text-sm text-muted-foreground mt-1.5">{errorMessage(session.error, "Check your connection and try again.")}</p>
            <Button variant="outline" size="sm" className="mt-5" onClick={() => session.refetch()} disabled={session.isFetching} data-testid="button-retry-session">
              <RotateCw className={cn("h-3.5 w-3.5 mr-1.5", session.isFetching && "animate-spin")} /> Try again
            </Button>
          </div>
        ) : connected ? (
          <section className="max-w-xl mx-auto text-center rise" data-testid="state-connected">
            <div className="relative mx-auto mb-6 h-16 w-16">
              <div className="absolute inset-0 rounded-2xl bg-success/25 blur-xl" />
              <div className="relative grid h-16 w-16 place-items-center rounded-2xl border border-success/40 bg-success/10 text-success">
                <CheckCircle2 className="h-7 w-7" />
              </div>
            </div>
            <div className="mono-label mb-3">Gmail connected</div>
            <h1 className="text-3xl md:text-4xl font-semibold tracking-tight">You are set, {s.name.split(" ")[0] || "there"}.</h1>
            <p className="text-muted-foreground mt-3 leading-relaxed">
              SENTRY can now read and draft in <span className="font-mono text-foreground" data-testid="text-gmail-email">{s.gmailEmail ?? "your Gmail account"}</span>. Nothing has been processed yet. Head to the dashboard and press Process when you want SENTRY to look at your inbox.
            </p>
            {actionError && <InlineError message={actionError} onRetry={goDashboard} />}
            <Button size="lg" className="mt-8" onClick={goDashboard} disabled={busy} data-testid="button-continue-dashboard">
              {finishing ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
              Continue to dashboard <ArrowRight className="h-4 w-4 ml-2" />
            </Button>
          </section>
        ) : (
          <div className="grid gap-10 lg:grid-cols-[1.1fr_1fr] lg:items-start">
            <section className="rise">
              <div className="mono-label mb-3">One last thing</div>
              <h1 className="text-3xl md:text-[42px] font-semibold tracking-tight leading-[1.08]">
                Connect your Gmail.<br /><span className="text-muted-foreground">On your terms.</span>
              </h1>
              <p className="text-muted-foreground mt-4 leading-relaxed max-w-lg">
                Signing in to SENTRY with Google does not give us your email. Gmail access is a separate approval, and only you can grant it for your own account.
              </p>

              {failure && (
                <div className="mt-6 rounded-xl border border-warning/40 bg-warning/10 p-4 rise" role="alert" data-testid={`status-callback-${callback}`}>
                  <div className="flex gap-3">
                    <MailX className="h-4 w-4 text-warning mt-0.5 shrink-0" />
                    <div className="flex-1">
                      <div className="text-sm font-medium">{failure.title}</div>
                      <p className="text-[13px] text-muted-foreground mt-1">{failure.body}</p>
                      <button className="mt-2 text-[12px] text-muted-foreground underline underline-offset-2 hover:text-foreground" onClick={clearCallback} data-testid="button-dismiss-callback">Dismiss</button>
                    </div>
                  </div>
                </div>
              )}
              {claimedButMissing && (
                <div className="mt-6 rounded-xl border border-warning/40 bg-warning/10 p-4 text-sm" role="alert" data-testid="status-callback-unverified">
                  We could not confirm the connection on our side yet. Try connecting again, or refresh in a moment.
                </div>
              )}
              {setupMissing && (
                <div className="mt-6 rounded-xl border border-border bg-muted/60 p-4 text-sm" data-testid="status-setup-missing">
                  <div className="font-medium">Gmail connection is not available right now</div>
                  <p className="text-[13px] text-muted-foreground mt-1">This service has not been fully set up yet. Please contact the workspace owner, or continue and connect later.</p>
                </div>
              )}
              {actionError && <InlineError message={actionError} onRetry={() => setActionError(null)} retryLabel="Dismiss" />}

              <div className="mt-8 flex flex-col sm:flex-row gap-3">
                {openInBrowser && !busy && !setupMissing ? (
                  <Button size="lg" asChild>
                    <a href={gmailBrowserSetupUrl()} target="_blank" rel="noopener noreferrer" data-testid="button-connect-gmail">
                      <ExternalLink className="h-4 w-4 mr-2" /> Connect your Gmail
                    </a>
                  </Button>
                ) : (
                <Button size="lg" onClick={handleConnect} disabled={busy || setupMissing} data-testid="button-connect-gmail">
                  {connect.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <KeyRound className="h-4 w-4 mr-2" />}
                  {connect.isPending ? "Opening Google" : failure || claimedButMissing ? "Try connecting again" : "Connect your Gmail"}
                </Button>
                )}
                {s.gmailOnboardingCompleted ? (
                  <Button size="lg" variant="outline" onClick={goDashboard} disabled={busy} data-testid="button-continue-dashboard">
                    {finishing && <Loader2 className="h-4 w-4 mr-2 animate-spin" />} Continue to dashboard
                  </Button>
                ) : (
                  <Button size="lg" variant="outline" onClick={handleSkip} disabled={busy} data-testid="button-skip-onboarding">
                    {(skip.isPending || finishing) && <Loader2 className="h-4 w-4 mr-2 animate-spin" />} Do this later
                  </Button>
                )}
              </div>
              {openInBrowser ? (
                <p className="mt-3 text-[12px] text-muted-foreground max-w-md" data-testid="text-gmail-browser-handoff">
                  Google sign-in cannot run inside this embedded preview. Open the new browser tab, sign in to SENTRY if asked, then connect Gmail there.
                </p>
              ) : browserHandoff ? (
                <p className="mt-3 text-[12px] text-signal max-w-md" role="status" data-testid="text-gmail-browser-ready">
                  You are now outside the embedded preview. Choose Connect your Gmail to continue securely to Google in this tab.
                </p>
              ) : null}
              <p className="text-[12px] text-muted-foreground mt-3 max-w-md">You can connect or disconnect any time from Settings.</p>
            </section>

            <aside className="surface p-5 md:p-6 rise" style={{ animationDelay: "120ms" }}>
              <div className="flex items-center gap-2 mb-5">
                <ShieldCheck className="h-4 w-4 text-success" />
                <span className="mono-label">What you are approving</span>
              </div>
              <ul className="space-y-4">
                {PROMISES.map((p, i) => (
                  <li key={p.title} className="flex gap-3 rise" style={{ animationDelay: `${200 + i * 80}ms` }}>
                    <span className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-lg", p.tone)}><p.icon className="h-4 w-4" /></span>
                    <div>
                      <div className="text-sm font-medium">{p.title}</div>
                      <p className="text-[13px] text-muted-foreground mt-0.5">{p.body}</p>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="mt-6 rounded-lg border border-dashed border-border p-3.5 text-[12px] leading-relaxed text-muted-foreground">
                <span className="font-medium text-foreground">A note on Google's wording.</span> Google's draft permission is technically broad enough to include sending. SENTRY does not use it to send. Every reply stays a draft until you send it from Gmail.
              </div>
              <div className="mt-4 font-mono text-[11px] text-muted-foreground">Encrypted tokens · Revoke any time</div>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}

function InlineError({ message, onRetry, retryLabel = "Retry" }: { message: string; onRetry: () => void; retryLabel?: string }) {
  return (
    <div className="mt-5 flex items-start gap-3 rounded-xl border border-destructive/40 bg-destructive/10 p-3.5 text-left text-sm" role="alert" data-testid="text-action-error">
      <AlertTriangle className="h-4 w-4 text-destructive mt-0.5 shrink-0" />
      <span className="flex-1">{message}</span>
      <button className="text-[12px] font-medium underline underline-offset-2" onClick={onRetry} data-testid="button-error-action">{retryLabel}</button>
    </div>
  );
}
