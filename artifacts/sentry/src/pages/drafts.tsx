import { useState } from "react";
import { Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { getListDraftsQueryKey, useDeleteDraft, useSaveGmailDraft, useUpdateDraft, type Draft } from "@workspace/api-client-react";
import { Check, Copy, ExternalLink, Loader2, MailCheck, PenLine, Save, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { EmptyState, ErrorState, PageHeader, SkeletonRows } from "@/components/sentry/bits";
import { useDraftsData, useRefreshInbox } from "@/hooks/use-sentry-data";
import { usePageMeta, useWorkspace } from "@/lib/workspace";
import { errorMessage, relative } from "@/lib/format";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

const STATUS: Record<Draft["status"], { label: string; cls: string }> = {
  local: { label: "Local", cls: "text-muted-foreground border-border" },
  edited: { label: "Edited", cls: "text-primary border-primary/30 bg-primary/10" },
  saved_to_gmail: { label: "In Gmail drafts", cls: "text-success border-success/30 bg-success/10" },
};

function DraftCard({ draft, index }: { draft: Draft; index: number }) {
  const { to, requireAuth } = useWorkspace();
  const { toast } = useToast();
  const qc = useQueryClient();
  const refresh = useRefreshInbox();
  const [editing, setEditing] = useState(false);
  const [content, setContent] = useState(draft.content);
  const [confirm, setConfirm] = useState(false);
  const [copied, setCopied] = useState(false);
  const update = useUpdateDraft();
  const del = useDeleteDraft();
  const gmail = useSaveGmailDraft();

  const patch = (d: Draft) => qc.setQueryData<Draft[]>(getListDraftsQueryKey(), (old) => old?.map((x) => (x.id === d.id ? d : x)));

  const save = () => {
    if (!requireAuth("Edit draft")) return;
    if (!content.trim()) { toast({ title: "Draft cannot be empty", variant: "destructive" }); return; }
    update.mutate({ id: draft.id, data: { content } }, {
      onSuccess: (d) => { patch(d); setEditing(false); toast({ title: "Draft updated" }); },
      onError: (e) => toast({ title: "Could not update", description: errorMessage(e), variant: "destructive" }),
    });
  };
  const toGmail = () => {
    if (!requireAuth("Save to Gmail drafts")) return;
    gmail.mutate({ id: draft.id }, {
      onSuccess: (d) => { patch(d); toast({ title: "Saved to Gmail drafts", description: "Review and send it from Gmail when ready." }); },
      onError: (e) => toast({ title: "Could not save to Gmail", description: errorMessage(e), variant: "destructive" }),
    });
  };
  const remove = () => {
    del.mutate({ id: draft.id }, {
      onSuccess: () => { qc.setQueryData<Draft[]>(getListDraftsQueryKey(), (old) => old?.filter((x) => x.id !== draft.id)); refresh(); setConfirm(false); toast({ title: "Draft deleted" }); },
      onError: (e) => toast({ title: "Could not delete", description: errorMessage(e), variant: "destructive" }),
    });
  };
  const copy = async () => {
    await navigator.clipboard.writeText(draft.content).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="surface overflow-hidden rise" style={{ animationDelay: `${index * 40}ms` }} data-testid={`card-draft-${draft.id}`}>
      <div className="flex flex-wrap items-center gap-2 px-5 pt-4">
        <span className={cn("rounded-md border px-1.5 py-0.5 text-[11px]", STATUS[draft.status].cls)}>{STATUS[draft.status].label}</span>
        <span className="rounded-md border border-border px-1.5 py-0.5 text-[11px] text-muted-foreground">{draft.tone}</span>
        <span className="ml-auto font-mono text-[11px] text-muted-foreground">updated {relative(draft.updatedAt)}</span>
      </div>
      <div className="px-5 pt-2">
        <h3 className="font-medium">{draft.subject}</h3>
        <div className="text-[12.5px] text-muted-foreground">To {draft.recipient}</div>
      </div>
      <div className="px-5 py-4">
        {editing ? (
          <Textarea value={content} onChange={(e) => setContent(e.target.value)} rows={8} className="text-[13.5px] leading-relaxed bg-background/50" data-testid={`input-draft-${draft.id}`} />
        ) : (
          <p className="whitespace-pre-wrap text-[13.5px] leading-relaxed text-foreground/85 line-clamp-6">{draft.content}</p>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-1.5 border-t border-border px-4 py-2.5">
        {editing ? (
          <>
            <Button size="sm" onClick={save} disabled={update.isPending || content === draft.content} data-testid={`button-save-draft-${draft.id}`}>
              {update.isPending ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> : <Save className="h-3.5 w-3.5 mr-1.5" />}Save
            </Button>
            <Button size="sm" variant="ghost" onClick={() => { setEditing(false); setContent(draft.content); }} data-testid={`button-cancel-edit-${draft.id}`}>Cancel</Button>
          </>
        ) : (
          <>
            <Button size="sm" variant="ghost" onClick={() => { setContent(draft.content); setEditing(true); }} data-testid={`button-edit-draft-${draft.id}`}><PenLine className="h-3.5 w-3.5 mr-1.5" />Edit</Button>
            <Button size="sm" variant="ghost" onClick={toGmail} disabled={gmail.isPending} data-testid={`button-gmail-draft-${draft.id}`}>
              {gmail.isPending ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> : <MailCheck className="h-3.5 w-3.5 mr-1.5" />}{draft.status === "saved_to_gmail" ? "Update in Gmail" : "Save to Gmail"}
            </Button>
            <Button size="sm" variant="ghost" onClick={copy} data-testid={`button-copy-draft-${draft.id}`}>{copied ? <Check className="h-3.5 w-3.5 mr-1.5 text-success" /> : <Copy className="h-3.5 w-3.5 mr-1.5" />}{copied ? "Copied" : "Copy"}</Button>
          </>
        )}
        <Button size="sm" variant="ghost" asChild className="ml-auto"><Link href={to(`/emails/${draft.emailId}`)} data-testid={`link-draft-email-${draft.id}`}><ExternalLink className="h-3.5 w-3.5 mr-1.5" />Email</Link></Button>
        <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => requireAuth("Delete draft") && setConfirm(true)} data-testid={`button-delete-draft-${draft.id}`} aria-label="Delete draft"><Trash2 className="h-3.5 w-3.5" /></Button>
      </div>
      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this draft?</AlertDialogTitle>
            <AlertDialogDescription>This removes the draft from SENTRY only. {draft.status === "saved_to_gmail" ? "The copy already saved in your Gmail drafts folder is left untouched." : "Your Gmail is not affected."}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={(e) => { e.preventDefault(); remove(); }} className="bg-destructive text-destructive-foreground hover:bg-destructive/90" data-testid="button-confirm-delete-draft">
              {del.isPending && <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />}Delete draft
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export default function DraftsPage() {
  usePageMeta("Drafts", "Reply drafts prepared by SENTRY. Edit, copy or save them to Gmail. Nothing is ever sent for you.");
  const q = useDraftsData();
  const drafts = [...(q.data ?? [])].sort((a, b) => +new Date(b.updatedAt) - +new Date(a.updatedAt));
  return (
    <>
      <PageHeader eyebrow="Replies" title="Drafts" description="Every reply waits for you. SENTRY writes, you decide, Gmail sends only when you do." />
      {q.isLoading ? <SkeletonRows rows={3} /> : q.error ? <ErrorState error={q.error} onRetry={q.refetch} /> : drafts.length === 0 ? (
        <EmptyState icon={<PenLine className="h-5 w-5" />} title="No drafts yet" body="Open an email that needs a reply and generate a draft in the tone you prefer." />
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">{drafts.map((d, i) => <DraftCard key={d.id} draft={d} index={i} />)}</div>
      )}
    </>
  );
}
