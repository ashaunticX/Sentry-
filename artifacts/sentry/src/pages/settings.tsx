import { useEffect, useRef, useState, type ReactNode } from "react";
import { useClerk, useUser } from "@clerk/react";
import { useQueryClient } from "@tanstack/react-query";
import { getGetSettingsQueryKey, useDeleteAccount, useDeleteAnalysis, useUpdateSettings, type Settings } from "@workspace/api-client-react";
import { AlertTriangle, Database, Loader2, Lock, Save, ShieldAlert, Trash2, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { ErrorState, PageHeader, SkeletonBlock } from "@/components/sentry/bits";
import { GmailConnection, SetupNotice } from "@/components/sentry/inbox-controls";
import { useRefreshInbox, useSession, useSettingsData } from "@/hooks/use-sentry-data";
import { usePageMeta, useWorkspace } from "@/lib/workspace";
import { useTheme } from "@/lib/theme";
import { useToast } from "@/hooks/use-toast";
import { errorMessage } from "@/lib/format";

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

function Section({ title, description, icon, children, danger }: { title: string; description: string; icon: ReactNode; children: ReactNode; danger?: boolean }) {
  return (
    <section className={`surface p-5 md:p-6 grid gap-5 md:grid-cols-[240px_1fr] rise ${danger ? "border-destructive/30" : ""}`}>
      <div>
        <div className={`flex items-center gap-2 text-sm font-medium ${danger ? "text-destructive" : ""}`}>{icon}{title}</div>
        <p className="text-[12.5px] text-muted-foreground mt-1.5 leading-relaxed">{description}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <Label className="text-[13px]">{label}</Label>
      {children}
      {hint && <p className="text-[11.5px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

function LiveAccount() {
  const { user, isLoaded } = useUser();
  const { toast } = useToast();
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (user) setName(user.fullName ?? ""); }, [user]);
  if (!isLoaded) return <SkeletonBlock className="h-24" />;
  const save = async () => {
    if (!user) return;
    const parts = name.trim().split(/\s+/);
    setSaving(true);
    try {
      await user.update({ firstName: parts[0] ?? "", lastName: parts.slice(1).join(" ") });
      toast({ title: "Profile updated" });
    } catch (e) {
      toast({ title: "Could not update profile", description: errorMessage(e), variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Full name">
        <div className="flex gap-2">
          <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={100} data-testid="input-full-name" />
          <Button variant="outline" onClick={save} disabled={saving || name.trim() === (user?.fullName ?? "")} data-testid="button-save-name">{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save"}</Button>
        </div>
      </Field>
      <Field label="Email" hint="Managed by your sign-in provider.">
        <Input value={user?.primaryEmailAddress?.emailAddress ?? ""} readOnly disabled data-testid="input-email" />
      </Field>
    </div>
  );
}

function Preferences({ initial }: { initial: Settings }) {
  const { mode, requireAuth } = useWorkspace();
  const { setTheme } = useTheme();
  const { toast } = useToast();
  const qc = useQueryClient();
  const update = useUpdateSettings();
  const [form, setForm] = useState<Settings>(initial);
  const initRef = useRef(false);
  useEffect(() => { if (!initRef.current) { initRef.current = true; setForm(initial); } }, [initial]);
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setForm((f) => ({ ...f, [k]: v }));
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);

  const save = () => {
    if (!requireAuth("Save preferences")) return;
    update.mutate({ data: { ...form, automaticProcessing: false, name: form.name.trim().slice(0, 100) } }, {
      onSuccess: (s) => { qc.setQueryData(getGetSettingsQueryKey(), s); setTheme(s.theme); toast({ title: "Preferences saved" }); },
      onError: (e) => toast({ title: "Could not save preferences", description: errorMessage(e), variant: "destructive" }),
    });
  };

  return (
    <div className="grid gap-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Display name" hint="How SENTRY signs reply drafts.">
          <Input value={form.name} maxLength={100} onChange={(e) => set("name", e.target.value)} data-testid="input-pref-name" />
        </Field>
        <Field label="Default reply tone">
          <Select value={form.defaultTone} onValueChange={(v) => set("defaultTone", v as Settings["defaultTone"])}>
            <SelectTrigger data-testid="select-tone"><SelectValue /></SelectTrigger>
            <SelectContent>{["Professional", "Friendly", "Concise"].map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
          </Select>
        </Field>
        <Field label="Summary length">
          <Select value={form.summaryLength} onValueChange={(v) => set("summaryLength", v as Settings["summaryLength"])}>
            <SelectTrigger data-testid="select-summary-length"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="short">Short</SelectItem><SelectItem value="balanced">Balanced</SelectItem><SelectItem value="detailed">Detailed</SelectItem></SelectContent>
          </Select>
        </Field>
        <Field label="Priority sensitivity" hint="Higher flags more mail as urgent.">
          <Select value={form.prioritySensitivity} onValueChange={(v) => set("prioritySensitivity", v as Settings["prioritySensitivity"])}>
            <SelectTrigger data-testid="select-sensitivity"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="low">Low</SelectItem><SelectItem value="balanced">Balanced</SelectItem><SelectItem value="high">High</SelectItem></SelectContent>
          </Select>
        </Field>
        <Field label="AI model">
          <Select value={form.model} onValueChange={(v) => set("model", v as Settings["model"])}>
            <SelectTrigger data-testid="select-model"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="gpt-5.4-mini">gpt-5.4-mini · fast</SelectItem><SelectItem value="gpt-5.6-terra">gpt-5.6-terra · thorough</SelectItem></SelectContent>
          </Select>
        </Field>
        <Field label="Theme">
          <Select value={form.theme} onValueChange={(v) => { set("theme", v as Settings["theme"]); setTheme(v as Settings["theme"]); }}>
            <SelectTrigger data-testid="select-theme"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="dark">Dark</SelectItem><SelectItem value="light">Light</SelectItem></SelectContent>
          </Select>
        </Field>
      </div>
      <Field label={`Batch size · ${form.batchLimit} emails per run`} hint="Between 1 and 50. Larger batches take longer.">
        <Slider min={1} max={50} step={1} value={[form.batchLimit]} onValueChange={([v]) => set("batchLimit", v ?? 1)} className="py-2" data-testid="slider-batch" />
      </Field>
      <div className="flex items-start gap-3 rounded-lg border border-dashed border-border p-3.5">
        <Switch checked={false} disabled aria-disabled data-testid="switch-auto-processing" />
        <div>
          <div className="text-[13px] font-medium flex items-center gap-1.5">Automatic processing <Lock className="h-3 w-3 text-muted-foreground" /></div>
          <p className="text-[12px] text-muted-foreground mt-0.5">Not available yet. Background processing requires a scheduler this deployment does not run, so SENTRY only analyzes mail when you press Process inbox.</p>
        </div>
      </div>
      <div className="flex items-center justify-end gap-2">
        {mode === "live" && dirty && <span className="text-[12px] text-muted-foreground">Unsaved changes</span>}
        <Button onClick={save} disabled={update.isPending || (mode === "live" && !dirty)} data-testid="button-save-settings">
          {update.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}Save preferences
        </Button>
      </div>
    </div>
  );
}

function Privacy() {
  const { requireAuth } = useWorkspace();
  const { toast } = useToast();
  const qc = useQueryClient();
  const refresh = useRefreshInbox();
  const { signOut } = useClerk();
  const delAnalysis = useDeleteAnalysis();
  const delAccount = useDeleteAccount();
  const [which, setWhich] = useState<null | "analysis" | "account">(null);
  const [typed, setTyped] = useState("");

  const run = () => {
    if (which === "analysis") {
      delAnalysis.mutate(undefined, {
        onSuccess: () => { qc.removeQueries({ predicate: (q) => String(q.queryKey[0]).startsWith("/api/emails") }); refresh(); setWhich(null); toast({ title: "Analysis data deleted", description: "Your Gmail mailbox was not touched." }); },
        onError: (e) => toast({ title: "Could not delete", description: errorMessage(e), variant: "destructive" }),
      });
    } else if (which === "account") {
      delAccount.mutate(undefined, {
        onSuccess: async () => { qc.clear(); await signOut({ redirectUrl: basePath || "/" }); },
        onError: (e) => toast({ title: "Could not delete account", description: errorMessage(e), variant: "destructive" }),
      });
    }
  };
  const pending = delAnalysis.isPending || delAccount.isPending;

  return (
    <div className="grid gap-3">
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-lg border border-border p-4">
        <Database className="h-4 w-4 text-muted-foreground shrink-0" />
        <div className="flex-1">
          <div className="text-[13.5px] font-medium">Delete analysis and drafts</div>
          <p className="text-[12px] text-muted-foreground">Removes SENTRY's stored summaries, scores and local drafts. Emails in Gmail and drafts already saved to Gmail stay untouched.</p>
        </div>
        <Button variant="outline" className="text-destructive border-destructive/30 hover:bg-destructive/10" onClick={() => requireAuth("Delete analysis data") && setWhich("analysis")} data-testid="button-delete-analysis"><Trash2 className="h-4 w-4 mr-1.5" />Delete data</Button>
      </div>
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-lg border border-destructive/30 bg-destructive/[0.04] p-4">
        <ShieldAlert className="h-4 w-4 text-destructive shrink-0" />
        <div className="flex-1">
          <div className="text-[13.5px] font-medium">Delete SENTRY account</div>
          <p className="text-[12px] text-muted-foreground">Erases your SENTRY data and disconnects Gmail. Your Gmail account and its contents are not deleted.</p>
        </div>
        <Button variant="destructive" onClick={() => requireAuth("Delete account") && setWhich("account")} data-testid="button-delete-account">Delete account</Button>
      </div>
      <AlertDialog open={which !== null} onOpenChange={(o) => { if (!o) { setWhich(null); setTyped(""); } }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-destructive" />{which === "account" ? "Delete your SENTRY account?" : "Delete all analysis data?"}</AlertDialogTitle>
            <AlertDialogDescription>
              {which === "account"
                ? "This permanently removes your SENTRY profile, settings, analysis and local drafts, and revokes Gmail access. Nothing in your Gmail mailbox is deleted. This cannot be undone."
                : "This permanently removes summaries, priority scores and local drafts stored by SENTRY. Your Gmail messages and Gmail drafts are not changed. You can re-process your inbox afterwards."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {which === "account" && (
            <div className="grid gap-1.5">
              <Label className="text-[12.5px]">Type DELETE to confirm</Label>
              <Input value={typed} onChange={(e) => setTyped(e.target.value)} data-testid="input-confirm-delete" />
            </div>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction disabled={pending || (which === "account" && typed !== "DELETE")} onClick={(e) => { e.preventDefault(); run(); }} className="bg-destructive text-destructive-foreground hover:bg-destructive/90" data-testid="button-confirm-privacy">
              {pending && <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />}{which === "account" ? "Delete account" : "Delete data"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export default function SettingsPage() {
  const { mode } = useWorkspace();
  usePageMeta("Settings", "Account, Gmail connection, AI preferences and privacy controls for SENTRY.");
  const settings = useSettingsData();
  const session = useSession();

  return (
    <>
      <PageHeader eyebrow="Control room" title="Settings" description="You decide what SENTRY reads, how it writes, and what it keeps." />
      <div className="space-y-4">
        <Section title="Account" description="Your SENTRY identity." icon={<UserRound className="h-4 w-4" />}>
          {mode === "live" ? <LiveAccount /> : (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Full name"><Input value="Dana Whitcombe" readOnly disabled /></Field>
              <Field label="Email" hint="Sample account"><Input value="dana@northwind-logistics.io" readOnly disabled /></Field>
            </div>
          )}
        </Section>
        <Section title="Gmail" description="Read and draft access only. SENTRY has no permission to send." icon={<Lock className="h-4 w-4" />}>
          <div className="space-y-3">
            {mode === "live" && session.data && <SetupNotice session={session.data} />}
            <GmailConnection session={session.data} compact />
          </div>
        </Section>
        <Section title="Intelligence" description="Tune how SENTRY reads, ranks and replies." icon={<Save className="h-4 w-4" />}>
          {settings.isLoading ? <SkeletonBlock className="h-64" /> : settings.error || !settings.data ? <ErrorState error={settings.error} onRetry={settings.refetch} /> : <Preferences initial={settings.data} />}
        </Section>
        <Section title="Privacy" description="Deletions affect only data stored by SENTRY. Gmail is never modified." icon={<ShieldAlert className="h-4 w-4" />} danger>
          {mode === "live" ? <Privacy /> : <DemoPrivacy />}
        </Section>
      </div>
    </>
  );
}

function DemoPrivacy() {
  const { requireAuth } = useWorkspace();
  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" onClick={() => requireAuth("Delete analysis data")} data-testid="button-delete-analysis"><Trash2 className="h-4 w-4 mr-1.5" />Delete analysis and drafts</Button>
      <Button variant="destructive" onClick={() => requireAuth("Delete account")} data-testid="button-delete-account">Delete account</Button>
    </div>
  );
}
