import { useEffect, useState } from "react";
import { Link } from "wouter";
import type { Email } from "@workspace/api-client-react";
import { ArrowUpRight, CalendarClock, ChevronLeft, ChevronRight, CornerUpLeft, Search, ShieldCheck, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { CategoryChip, EmptyState, ErrorState, PageHeader, PriorityMeter, SkeletonRows } from "@/components/sentry/bits";
import { useEmailsData } from "@/hooks/use-sentry-data";
import { usePageMeta, useWorkspace } from "@/lib/workspace";
import { CATEGORIES, CATEGORY_STYLE, shortTime } from "@/lib/format";
import { cn } from "@/lib/utils";

function PriorityCard({ email, index }: { email: Email; index: number }) {
  const { to } = useWorkspace();
  return (
    <Link href={to(`/emails/${email.id}`)} className="surface surface-hover group block p-4 md:p-5 rise" style={{ animationDelay: `${index * 40}ms` }} data-testid={`card-priority-${email.id}`}>
      <div className="flex items-start gap-4">
        <div className="hidden sm:flex w-12 shrink-0 flex-col items-center pt-0.5">
          <span className="font-mono text-2xl tabular-nums font-medium">{email.priorityScore}</span>
          <PriorityMeter score={email.priorityScore} showValue={false} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <CategoryChip category={email.category} />
            {email.requiresReply && <span className="inline-flex items-center gap-1 text-[11px] text-warning"><CornerUpLeft className="h-3 w-3" />Reply needed</span>}
            <span className="ml-auto font-mono text-[11px] text-muted-foreground">{email.sender} · {shortTime(email.receivedAt)}</span>
          </div>
          <h3 className="mt-2 font-medium leading-snug group-hover:text-primary transition-colors">{email.subject}</h3>
          <p className="text-[13.5px] text-muted-foreground mt-1.5 leading-relaxed">{email.summary}</p>
          {email.importantDates.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-3">
              {email.importantDates.slice(0, 2).map((d) => <span key={d} className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-0.5 text-[11.5px]"><CalendarClock className="h-3 w-3 text-signal" />{d}</span>)}
            </div>
          )}
          <div className="mt-3 flex items-center gap-1.5 text-[13px] text-primary">{email.recommendedAction}<ArrowUpRight className="h-3.5 w-3.5 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all" /></div>
        </div>
      </div>
    </Link>
  );
}

export default function PriorityPage() {
  usePageMeta("Priority", "Every analyzed email organized into Urgent, Important, Normal, Low Priority and Promotional, ranked by priority score.");
  const [replyOnly, setReplyOnly] = useState(false);
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    const t = setTimeout(() => { setSearch(text.trim()); setPage(1); }, 300);
    return () => clearTimeout(t);
  }, [text]);

  const list = useEmailsData({ sort: "priority", page, ...(search ? { search } : {}), ...(category ? { category } : {}), ...(replyOnly ? { requiresReply: true } : {}) });
  const d = list.data;
  const items = d?.items ?? [];
  const pages = d ? Math.max(1, Math.ceil(d.total / (d.pageSize || 1))) : 1;
  const sections = (category ? CATEGORIES.filter((c) => c === category) : CATEGORIES).map((c) => ({ category: c, emails: items.filter((e) => e.category === c) }));
  const filtered = !!(search || category || replyOnly);

  return (
    <>
      <PageHeader eyebrow="Priority queue" title="Inbox by priority" description="Every analyzed email, grouped into five categories and ranked by score within each."
        actions={
          <div className="flex rounded-lg border border-border p-0.5">
            {[{ v: false, l: "All emails" }, { v: true, l: "Needs reply" }].map((o) => (
              <Button key={o.l} size="sm" variant="ghost" onClick={() => { setReplyOnly(o.v); setPage(1); }} className={cn("h-7 text-xs", replyOnly === o.v && "bg-primary/15 text-primary hover:bg-primary/20")} data-testid={`button-filter-${o.v ? "reply" : "all"}`}>{o.l}</Button>
            ))}
          </div>
        } />
      <div className="surface p-3 mb-5 flex flex-col gap-3 md:flex-row md:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Search sender, subject or summary" className="pl-9 bg-background/50" data-testid="input-priority-search" />
          {text && <button onClick={() => setText("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground" aria-label="Clear search" data-testid="button-priority-clear-search"><X className="h-4 w-4" /></button>}
        </div>
        <Select value={category || "all"} onValueChange={(v) => { setCategory(v === "all" ? "" : v); setPage(1); }}>
          <SelectTrigger className="w-full md:w-[170px] bg-background/50" data-testid="select-priority-category"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All categories</SelectItem>
            {CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {list.isLoading ? <SkeletonRows rows={4} /> : list.error || !d ? <ErrorState error={list.error} onRetry={list.refetch} /> : items.length === 0 ? (
        <EmptyState icon={<ShieldCheck className="h-5 w-5" />} title={filtered ? "No emails match these filters" : "No analyzed emails yet"} body={filtered ? "Try a different search or category." : "Process your inbox from the Overview to see it ranked here."} />
      ) : (
        <div className={cn("space-y-7 transition-opacity", list.isFetching && "opacity-70")}>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[12px] text-muted-foreground font-mono" data-testid="text-priority-counts">
            <span>{d.total} total · page {d.page} of {pages} · {items.length} shown</span>
            {sections.map((s) => <span key={s.category} className="inline-flex items-center gap-1.5"><span className={cn("h-2 w-2 rounded-sm", CATEGORY_STYLE[s.category].dot)} />{s.category} {s.emails.length}</span>)}
          </div>
          {sections.map((s) => (
            <section key={s.category} data-testid={`section-priority-${s.category}`}>
              <div className="flex items-center gap-2.5 mb-3">
                <span className={cn("h-2.5 w-2.5 rounded-sm", CATEGORY_STYLE[s.category].dot)} />
                <h2 className="text-sm font-medium">{s.category}</h2>
                <span className="rounded-md border border-border px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">{s.emails.length} on this page</span>
                <div className="h-px flex-1 bg-border" />
              </div>
              {s.emails.length === 0 ? (
                <p className="text-[12.5px] text-muted-foreground pl-5">No {s.category.toLowerCase()} emails on this page.</p>
              ) : (
                <div className="space-y-3">{s.emails.map((e, i) => <PriorityCard key={e.id} email={e} index={i} />)}</div>
              )}
            </section>
          ))}
          <div className="flex items-center justify-between text-[13px]">
            <span className="text-muted-foreground font-mono text-[12px]">{(d.page - 1) * d.pageSize + 1}–{Math.min(d.page * d.pageSize, d.total)} of {d.total}</span>
            <div className="flex items-center gap-1">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)} data-testid="button-priority-prev"><ChevronLeft className="h-4 w-4" /></Button>
              <span className="px-2 font-mono text-[12px]">{page} / {pages}</span>
              <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage(page + 1)} data-testid="button-priority-next"><ChevronRight className="h-4 w-4" /></Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
