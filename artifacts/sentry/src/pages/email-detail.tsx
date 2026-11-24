import { Link, useParams } from "wouter";
import { ArrowLeft, CalendarClock, CheckCircle2, CornerUpLeft, FileText, Gauge, Lightbulb, MailQuestion, Paperclip } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, CategoryChip, EmptyState, ErrorState, PriorityMeter, SkeletonBlock } from "@/components/sentry/bits";
import { ReplyComposer } from "@/components/sentry/reply-composer";
import { useEmailData } from "@/hooks/use-sentry-data";
import { usePageMeta, useWorkspace } from "@/lib/workspace";
import { bytes, errorStatus, longTime, relative } from "@/lib/format";

/** Render body as plain text only: strip any tags and decode basic entities, never inject HTML. */
function toPlainText(body: string) {
  return body
    .replace(/<\s*br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|tr)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export default function EmailDetailPage() {
  const { to, mode } = useWorkspace();
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const q = useEmailData(id);
  const email = q.data;
  usePageMeta(email ? email.subject : "Email", "Email analysis: summary, key points, dates and a reply draft you control.");

  const back = (
    <Button variant="ghost" size="sm" asChild className="-ml-2 mb-4 text-muted-foreground">
      <Link href={to("/emails")} data-testid="link-back-emails"><ArrowLeft className="h-4 w-4 mr-1.5" />All emails</Link>
    </Button>
  );

  if (q.isLoading) return <>{back}<div className="grid gap-5 lg:grid-cols-[1fr_340px]"><SkeletonBlock className="h-[520px]" /><SkeletonBlock className="h-[360px]" /></div></>;
  if (q.error || !email) {
    if (errorStatus(q.error) === 404 || !Number.isFinite(id)) {
      return <>{back}<EmptyState icon={<MailQuestion className="h-5 w-5" />} title="Email not found" body={mode === "demo" ? "This sample email does not exist." : "It may have been removed when analysis data was cleared."} /></>;
    }
    return <>{back}<ErrorState error={q.error} onRetry={q.refetch} /></>;
  }

  return (
    <>
      {back}
      <div className="grid gap-5 lg:grid-cols-[1fr_340px] items-start">
        <div className="space-y-5 min-w-0">
          <article className="surface overflow-hidden rise">
            <header className="p-5 md:p-6 border-b border-border">
              <div className="flex flex-wrap items-center gap-2 mb-3">
                <CategoryChip category={email.category} />
                {email.requiresReply && <span className="inline-flex items-center gap-1 rounded-md border border-warning/30 bg-warning/10 px-1.5 py-0.5 text-[11px] text-warning"><CornerUpLeft className="h-3 w-3" />Reply needed</span>}
                <span className="ml-auto"><PriorityMeter score={email.priorityScore} /></span>
              </div>
              <h1 className="text-xl md:text-2xl font-semibold tracking-tight leading-snug" data-testid="text-email-subject">{email.subject}</h1>
              <div className="flex items-center gap-3 mt-4">
                <Avatar name={email.sender} className="h-9 w-9" />
                <div className="min-w-0 text-[13px]">
                  <div className="font-medium" data-testid="text-email-sender">{email.sender} <span className="text-muted-foreground font-normal">&lt;{email.senderEmail}&gt;</span></div>
                  <div className="text-muted-foreground">to {email.recipient} · {longTime(email.receivedAt)}</div>
                </div>
              </div>
            </header>
            <div className="p-5 md:p-6">
              <div className="whitespace-pre-wrap break-words text-[14.5px] leading-[1.75] text-foreground/90" data-testid="text-email-body">{toPlainText(email.body) || email.snippet}</div>
              {email.attachments.length > 0 && (
                <div className="mt-6 flex flex-wrap gap-2">
                  {email.attachments.map((a) => (
                    <div key={a.filename} className="flex items-center gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-[12.5px]" data-testid={`attachment-${a.filename}`}>
                      <Paperclip className="h-3.5 w-3.5 text-muted-foreground" />
                      <span className="max-w-[220px] truncate">{a.filename}</span>
                      <span className="font-mono text-[11px] text-muted-foreground">{bytes(a.size)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </article>
          <ReplyComposer key={email.id} email={email} />
        </div>

        <aside className="space-y-4 lg:sticky lg:top-6">
          <div className="surface p-5 rise" style={{ animationDelay: "80ms" }}>
            <div className="flex items-center gap-2 mono-label mb-3"><FileText className="h-3.5 w-3.5" />Summary</div>
            <p className="text-[14px] leading-relaxed" data-testid="text-email-summary">{email.summary}</p>
            {email.keyPoints.length > 0 && (
              <ul className="mt-4 space-y-2">
                {email.keyPoints.map((k) => <li key={k} className="flex gap-2 text-[13px]"><CheckCircle2 className="h-3.5 w-3.5 text-signal shrink-0 mt-[3px]" />{k}</li>)}
              </ul>
            )}
          </div>
          {email.importantDates.length > 0 && (
            <div className="surface p-5 rise" style={{ animationDelay: "120ms" }}>
              <div className="flex items-center gap-2 mono-label mb-3"><CalendarClock className="h-3.5 w-3.5" />Dates</div>
              <ul className="space-y-2">{email.importantDates.map((d) => <li key={d} className="text-[13px] border-l-2 border-signal/60 pl-3">{d}</li>)}</ul>
            </div>
          )}
          <div className="surface p-5 rise" style={{ animationDelay: "160ms" }}>
            <div className="flex items-center gap-2 mono-label mb-3"><Lightbulb className="h-3.5 w-3.5" />Recommended</div>
            <p className="text-[13.5px]">{email.recommendedAction}</p>
            <p className="text-[12.5px] text-muted-foreground mt-2">{email.replyReasoning}</p>
            <div className="mt-4 grid grid-cols-2 gap-3 border-t border-border pt-4 text-[12px]">
              <div><div className="text-muted-foreground flex items-center gap-1"><Gauge className="h-3 w-3" />Urgency</div><div className="mt-0.5 font-medium">{email.urgencyLevel}</div></div>
              <div><div className="text-muted-foreground">Analyzed</div><div className="mt-0.5 font-medium">{relative(email.processedAt)}</div></div>
            </div>
          </div>
        </aside>
      </div>
    </>
  );
}
