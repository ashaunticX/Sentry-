import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  getListDraftsQueryKey, useGenerateReply, useSaveGmailDraft, useUpdateDraft,
  type Draft, type Email, type Tone,
} from "@workspace/api-client-react";
import { Check, Copy, Loader2, MailCheck, Save, ShieldCheck, Sparkles, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useToast } from "@/hooks/use-toast";
import { useWorkspace } from "@/lib/workspace";
import { errorMessage, relative } from "@/lib/format";
import { useDraftsData, useRefreshInbox, useSettingsData } from "@/hooks/use-sentry-data";

const TONES: Tone[] = ["Professional", "Friendly", "Concise"];
const STATUS_LABEL: Record<Draft["status"], string> = { local: "Local draft", edited: "Edited locally", saved_to_gmail: "Saved to Gmail" };

export function ReplyComposer({ email }: { email: Email }) {
  const { requireAuth } = useWorkspace();
  const { toast } = useToast();
  const qc = useQueryClient();
  const refresh = useRefreshInbox();
  const drafts = useDraftsData();
  const settings = useSettingsData();
  const existing = (drafts.data ?? []).filter((d) => d.emailId === email.id).sort((a, b) => +new Date(b.updatedAt) - +new Date(a.updatedAt))[0];

  const [draft, setDraft] = useState<Draft | undefined>(existing);
  const [tone, setTone] = useState<Tone>(existing?.tone ?? settings.data?.defaultTone ?? "Professional");
  const [content, setContent] = useState(existing?.content ?? "");
  const [copied, setCopied] = useState(false);
  const initFor = useRef<number | null>(existing ? existing.id : null);
  const initializedDefaultTone = useRef(false);

  useEffect(() => {
    if (!initializedDefaultTone.current && settings.data) {
      initializedDefaultTone.current = true;
      if (!existing && !content) setTone(settings.data.defaultTone);
    }
  }, [settings.data, existing, content]);

  useEffect(() => {
    if (existing && initFor.current !== existing.id) {
      initFor.current = existing.id;
      setDraft(existing);
      setContent(existing.content);
      setTone(existing.tone);
    }
  }, [existing]);

  const generate = useGenerateReply();
  const update = useUpdateDraft();
  const saveGmail = useSaveGmailDraft();
  const dirty = !!draft && content !== draft.content;

  const patchDraft = (d: Draft) => {
    setDraft(d);
    initFor.current = d.id;
    qc.setQueryData<Draft[]>(getListDraftsQueryKey(), (old) => (old ? [d, ...old.filter((x) => x.id !== d.id)] : old));
  };

  const onGenerate = () => {
    if (!requireAuth(draft ? "Regenerate reply" : "Generate reply")) return;
    generate.mutate({ id: email.id, data: { tone } }, {
      onSuccess: (d) => { patchDraft(d); setContent(d.content); refresh(); toast({ title: "Reply drafted", description: `${d.tone} tone. Review before saving.` }); },
      onError: (e) => toast({ title: "Could not generate reply", description: errorMessage(e), variant: "destructive" }),
    });
  };
  const onSave = () => {
    if (!draft || !requireAuth("Save draft")) return;
    if (!content.trim()) { toast({ title: "Draft is empty", variant: "destructive" }); return; }
    update.mutate({ id: draft.id, data: { content } }, {
      onSuccess: (d) => { patchDraft(d); toast({ title: "Draft saved locally" }); },
      onError: (e) => toast({ title: "Could not save", description: errorMessage(e), variant: "destructive" }),
    });
  };
  const onGmail = async () => {
    if (!draft || !requireAuth("Save to Gmail drafts")) return;
    try {
      if (dirty) patchDraft(await update.mutateAsync({ id: draft.id, data: { content } }));
      saveGmail.mutate({ id: draft.id }, {
        onSuccess: (d) => { patchDraft(d); refresh(); toast({ title: "Saved to Gmail drafts", description: "Open Gmail to review and send it yourself." }); },
        onError: (e) => toast({ title: "Could not save to Gmail", description: errorMessage(e), variant: "destructive" }),
      });
    } catch (e) {
      toast({ title: "Could not save", description: errorMessage(e), variant: "destructive" });
    }
  };
  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      toast({ title: "Clipboard unavailable", variant: "destructive" });
    }
  };

  return (
    <div className="surface overflow-hidden" data-testid="card-reply-composer">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3.5">
        <div className="flex items-center gap-2">
          <Wand2 className="h-4 w-4 text-primary" />
          <span className="text-sm font-medium">Reply draft</span>
          {draft && <span className="rounded-md border border-border px-1.5 py-0.5 text-[11px] text-muted-foreground" data-testid="status-draft">{dirty ? "Unsaved changes" : STATUS_LABEL[draft.status]}</span>}
        </div>
        <ToggleGroup type="single" value={tone} onValueChange={(v) => v && setTone(v as Tone)} className="rounded-lg border border-border p-0.5">
          {TONES.map((t) => (
            <ToggleGroupItem key={t} value={t} className="h-7 px-2.5 text-xs data-[state=on]:bg-primary/15 data-[state=on]:text-primary" data-testid={`toggle-tone-${t}`}>{t}</ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>

      {draft || generate.isPending ? (
        <div className="p-5">
          {generate.isPending ? (
            <div className="space-y-2.5 py-2" data-testid="state-generating">
              {[92, 84, 96, 60].map((w, i) => <div key={i} className="h-3 rounded bg-muted animate-pulse" style={{ width: `${w}%` }} />)}
              <p className="text-[12px] text-muted-foreground pt-2 inline-flex items-center gap-1.5"><Loader2 className="h-3 w-3 animate-spin" />Writing a {tone.toLowerCase()} reply</p>
            </div>
          ) : (
            <>
              <div className="text-[12px] text-muted-foreground mb-2 font-mono truncate">To {draft?.recipient} · {draft?.subject}</div>
              <Textarea value={content} onChange={(e) => setContent(e.target.value)} rows={10} className="resize-y bg-background/50 text-[13.5px] leading-relaxed" data-testid="input-draft-content" />
              <div className="flex flex-wrap items-center gap-2 mt-3">
                <Button size="sm" variant="outline" onClick={onSave} disabled={!dirty || update.isPending} data-testid="button-save-draft">
                  {update.isPending ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> : <Save className="h-3.5 w-3.5 mr-1.5" />}Save changes
                </Button>
                <Button size="sm" onClick={onGmail} disabled={saveGmail.isPending || !content.trim()} data-testid="button-save-gmail">
                  {saveGmail.isPending ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> : <MailCheck className="h-3.5 w-3.5 mr-1.5" />}
                  {draft?.status === "saved_to_gmail" && !dirty ? "Update Gmail draft" : "Save to Gmail drafts"}
                </Button>
                <Button size="sm" variant="ghost" onClick={onCopy} data-testid="button-copy-draft">
                  {copied ? <Check className="h-3.5 w-3.5 mr-1.5 text-success" /> : <Copy className="h-3.5 w-3.5 mr-1.5" />}{copied ? "Copied" : "Copy"}
                </Button>
                <Button size="sm" variant="ghost" onClick={onGenerate} disabled={generate.isPending} className="ml-auto" data-testid="button-regenerate">
                  <Sparkles className="h-3.5 w-3.5 mr-1.5" />Regenerate
                </Button>
              </div>
              {draft && <p className="text-[11.5px] text-muted-foreground mt-3">Updated {relative(draft.updatedAt)}.</p>}
            </>
          )}
        </div>
      ) : (
        <div className="p-6 text-center">
          <p className="text-sm text-muted-foreground max-w-sm mx-auto">{email.requiresReply ? "SENTRY thinks this one needs a reply. Pick a tone and generate a draft you can edit." : "No reply expected, but you can still draft one."}</p>
          <Button className="mt-4" onClick={onGenerate} data-testid="button-generate-reply"><Sparkles className="h-4 w-4 mr-2" />Generate {tone.toLowerCase()} reply</Button>
        </div>
      )}
      <div className="flex items-center gap-2 border-t border-border bg-muted/30 px-5 py-2.5 text-[11.5px] text-muted-foreground">
        <ShieldCheck className="h-3.5 w-3.5 text-success" /> SENTRY never sends email. Drafts stay here or in your Gmail drafts folder until you send them yourself.
      </div>
    </div>
  );
}
