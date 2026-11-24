import { useState } from "react";
import { useConnectGmail, useDisconnectGmail, useProcessInbox, type ProcessingResult, type Session } from "@workspace/api-client-react";
import { AlertTriangle, CheckCircle2, ExternalLink, KeyRound, Link2, Loader2, Mail, RefreshCcw, ScanLine, Unplug } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { useWorkspace } from "@/lib/workspace";
import { errorMessage, relative } from "@/lib/format";
import { useRefreshInbox } from "@/hooks/use-sentry-data";
import { gmailBrowserSetupUrl, isEmbeddedWindow } from "@/lib/gmail-navigation";
import { GMAIL_CALLBACK_FAILURES, readGmailCallbackStatus } from "@/lib/gmail-callback";

const REQUIRED_ENV = ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "GOOGLE_REDIRECT_URI", "TOKEN_ENCRYPTION_KEY"];

export function SetupNotice({ session }: { session: Session }) {
  const missing = session.missingConfiguration.length ? session.missingConfiguration : session.gmailConfigured ? [] : REQUIRED_ENV;
  if (session.gmailConfigured && session.aiConfigured && missing.length === 0) return null;
  return (
    <div className="surface p-5 border-warning/30" data-testid="card-setup-required">
      <div className="flex items-start gap-3">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-warning/10 text-warning"><KeyRound className="h-4 w-4" /></span>
        <div className="min-w-0">
          <h3 className="font-medium text-sm">Setup needed before SENTRY can read Gmail</h3>
          <p className="text-[13px] text-muted-foreground mt-1">
            {!session.gmailConfigured && "Google OAuth is not configured for this deployment. "}
            {!session.aiConfigured && "The AI analysis service is not configured. "}
            The app owner needs to correct the missing or invalid settings below, then restart the app. Google Cloud must register the exact callback for this SENTRY address.
          </p>
          <div className="flex flex-wrap gap-1.5 mt-3">
            {missing.map((m) => (
              <code key={m} className="rounded-md border border-border bg-muted px-2 py-0.5 font-mono text-[11.5px]" data-testid={`text-missing-${m}`}>{m}</code>
            ))}
          </div>
          <GmailSetupDetails session={session} />
        </div>
      </div>
    </div>
  );
}

export function GmailSetupDetails({ session }: { session: Session }) {
  if (!session.gmailConfigurationIssues?.length) return null;
  return (
    <details className="mt-3 text-[12px]" data-testid="details-gmail-setup">
      <summary className="cursor-pointer font-medium">App owner setup details</summary>
      <ul className="mt-2 list-disc pl-4 space-y-2 text-muted-foreground">
        {session.gmailConfigurationIssues.map((issue) => <li key={issue}>{issue}</li>)}
      </ul>
      {session.gmailExpectedRedirectUri && (
        <div className="mt-3">
          <p className="font-medium">Expected Authorized redirect URI for this address</p>
          <code className="mt-1 block break-all rounded-md border border-border bg-muted p-2 select-all" data-testid="text-expected-gmail-callback">{session.gmailExpectedRedirectUri}</code>
          <p className="mt-2 text-muted-foreground">Google Cloud → Google Auth Platform → Clients → your Web application client → Authorized redirect URIs. Use the same URL in this environment's redirect setting. Client ID and client secret must belong to that same client.</p>
          <p className="mt-2 text-muted-foreground">A valid callback does not establish public approval. An external audience, Google verification for Gmail access, and a published app must be confirmed separately.</p>
        </div>
      )}
    </details>
  );
}

export function GmailConnection({ session, compact = false }: { session: Session | undefined; compact?: boolean }) {
  const { requireAuth, mode } = useWorkspace();
  const { toast } = useToast();
  const refresh = useRefreshInbox();
  const connect = useConnectGmail();
  const disconnect = useDisconnectGmail();
  const [confirm, setConfirm] = useState(false);
  const [connectError, setConnectError] = useState<string | null>(null);
  const openInBrowser = mode === "live" && isEmbeddedWindow();
  const callback = mode === "live" ? readGmailCallbackStatus() : null;
  const callbackFailure = callback && callback !== "connected" ? GMAIL_CALLBACK_FAILURES[callback] : null;

  const onConnect = () => {
    if (!requireAuth("Connect Gmail")) return;
    if (isEmbeddedWindow()) {
      setConnectError("Open Gmail setup in a new browser tab to continue to Google.");
      return;
    }
    setConnectError(null);
    connect.mutate(undefined, {
      onSuccess: (r) => { window.location.href = r.url; },
      onError: (e) => setConnectError(errorMessage(e, "Could not start the Google sign-in.")),
    });
  };
  const onDisconnect = () => {
    disconnect.mutate(undefined, {
      onSuccess: () => { toast({ title: "Gmail disconnected", description: "SENTRY no longer has access to your mailbox." }); refresh(); setConfirm(false); },
      onError: (e) => toast({ title: "Could not disconnect", description: errorMessage(e), variant: "destructive" }),
    });
  };

  const connected = !!session?.gmailConnected;
  return (
    <div className={compact ? "" : "surface p-5"} data-testid="card-gmail">
      <div className="flex items-center gap-3">
        <span className={`grid h-9 w-9 place-items-center rounded-xl ${connected ? "bg-success/10 text-success" : "bg-muted text-muted-foreground"}`}><Mail className="h-4 w-4" /></span>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-medium">Gmail</div>
          <div className="text-[12.5px] text-muted-foreground truncate" data-testid="text-gmail-status">
            {connected ? `Connected as ${session?.gmailEmail ?? "your account"}` : session && !session.gmailConfigured ? "Unavailable until OAuth is configured" : "Not connected"}
          </div>
        </div>
        {connected ? (
          <Button size="sm" variant="outline" onClick={() => setConfirm(true)} data-testid="button-disconnect-gmail"><Unplug className="h-3.5 w-3.5 mr-1.5" />Disconnect</Button>
        ) : openInBrowser && session?.gmailConfigured !== false ? (
          <Button size="sm" asChild>
            <a href={gmailBrowserSetupUrl()} target="_blank" rel="noopener noreferrer" data-testid="button-connect-gmail">
              <ExternalLink className="h-3.5 w-3.5 mr-1.5" />Connect Gmail
            </a>
          </Button>
        ) : (
          <Button size="sm" onClick={onConnect} disabled={connect.isPending || session?.gmailConfigured === false} data-testid="button-connect-gmail">
            {connect.isPending ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> : <Link2 className="h-3.5 w-3.5 mr-1.5" />}Connect Gmail
          </Button>
        )}
      </div>
      {callbackFailure && (
        <div className="mt-3 rounded-lg border border-warning/40 bg-warning/10 p-3 text-[12.5px]" role="alert" data-testid="text-gmail-callback-error">
          <p className="font-medium">{callbackFailure.title}</p>
          <p className="mt-1 text-muted-foreground">{callbackFailure.body}</p>
        </div>
      )}
      {openInBrowser && !connected && (
        <p className="mt-3 text-[12px] text-muted-foreground" data-testid="text-gmail-browser-handoff">
          Gmail setup opens in a new browser tab. Google sign-in cannot run inside this embedded preview. You may need to sign in to SENTRY again.
        </p>
      )}
      {connectError && (
        <div className="mt-3 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/[0.07] p-3 text-[12.5px]" data-testid="text-connect-error">
          <AlertTriangle className="h-4 w-4 text-destructive shrink-0 mt-px" />
          <span>{connectError}</span>
        </div>
      )}
      {!compact && <p className="text-[12px] text-muted-foreground mt-3">SENTRY requests read and draft permissions only. It never sends email on your behalf.</p>}
      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Disconnect Gmail?</AlertDialogTitle>
            <AlertDialogDescription>SENTRY will stop reading new mail and revoke its stored token. Your Gmail mailbox and any drafts already saved in Gmail are not changed.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={(e) => { e.preventDefault(); onDisconnect(); }} data-testid="button-confirm-disconnect">
              {disconnect.isPending && <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />}Disconnect
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export function ProcessInboxPanel({ session, lastProcessedAt }: { session: Session | undefined; lastProcessedAt: string | null | undefined }) {
  const { mode, requireAuth } = useWorkspace();
  const refresh = useRefreshInbox();
  const process = useProcessInbox();
  const [result, setResult] = useState<ProcessingResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [batches, setBatches] = useState(0);

  const ready = mode === "demo" || (!!session?.gmailConnected && !!session?.aiConfigured);
  const run = (pageToken?: string) => {
    if (!requireAuth("Process inbox")) return;
    setError(null);
    process.mutate(
      { data: pageToken ? { pageToken } : {} },
      {
        onSuccess: (r) => { setResult(r); setBatches((b) => (pageToken ? b + 1 : 1)); refresh(); },
        onError: (e) => setError(errorMessage(e, "Processing failed.")),
      },
    );
  };

  const blockedReason = mode === "live" && session
    ? !session.gmailConnected ? "Connect Gmail to analyze your inbox." : !session.aiConfigured ? "AI analysis is not configured on the server yet." : null
    : null;

  return (
    <div className="surface relative overflow-hidden p-5" data-testid="card-process-inbox">
      {process.isPending && <div className="absolute inset-x-0 top-0 h-[2px] overflow-hidden"><div className="h-full w-1/3 bg-gradient-to-r from-transparent via-signal to-transparent scanline" /></div>}
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="mono-label">Triage engine</div>
          <h3 className="mt-1.5 font-medium">Analyze the newest batch</h3>
          <p className="text-[13px] text-muted-foreground mt-1">Last run {relative(lastProcessedAt)}. Reads, scores and summarizes. Never sends.</p>
        </div>
        <ScanLine className="h-5 w-5 text-signal shrink-0" />
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button onClick={() => run()} disabled={process.isPending || (!ready && mode === "live")} data-testid="button-process-inbox">
          {process.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <RefreshCcw className="h-4 w-4 mr-2" />}
          {process.isPending ? "Analyzing" : "Process inbox"}
        </Button>
        {result?.nextPageToken && (
          <Button variant="outline" onClick={() => run(result.nextPageToken ?? undefined)} disabled={process.isPending} data-testid="button-process-next">Process next batch</Button>
        )}
      </div>
      {blockedReason && <p className="text-[12.5px] text-warning mt-3" data-testid="text-process-blocked">{blockedReason}</p>}
      {error && (
        <div className="mt-3 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/[0.07] p-3 text-[12.5px]" data-testid="text-process-error">
          <AlertTriangle className="h-4 w-4 text-destructive shrink-0 mt-px" /><span>{error}</span>
        </div>
      )}
      {result && (
        <div className="mt-4 rounded-lg border border-border bg-background/40 p-3 rise" data-testid="card-process-result">
          <div className="flex items-center gap-2 text-[13px]">
            {result.failed > 0 ? <AlertTriangle className="h-4 w-4 text-warning" /> : <CheckCircle2 className="h-4 w-4 text-success" />}
            <span>{result.message}</span>
          </div>
          <div className="grid grid-cols-3 gap-2 mt-3 font-mono text-[12px]">
            <div><div className="text-muted-foreground text-[10.5px] uppercase tracking-wider">Processed</div><div className="text-lg tabular-nums" data-testid="text-processed-count">{result.processed}</div></div>
            <div><div className="text-muted-foreground text-[10.5px] uppercase tracking-wider">Skipped</div><div className="text-lg tabular-nums" data-testid="text-skipped-count">{result.skipped}</div></div>
            <div><div className="text-muted-foreground text-[10.5px] uppercase tracking-wider">Failed</div><div className={`text-lg tabular-nums ${result.failed ? "text-destructive" : ""}`} data-testid="text-failed-count">{result.failed}</div></div>
          </div>
          {result.failed > 0 && <p className="text-[12px] text-muted-foreground mt-2">Some messages could not be analyzed. They will be retried on the next run.</p>}
          {batches > 1 && <p className="text-[11.5px] text-muted-foreground mt-1">Batch {batches} of this session.</p>}
          {!result.nextPageToken && <p className="text-[11.5px] text-muted-foreground mt-1">No further batches available right now.</p>}
        </div>
      )}
    </div>
  );
}
