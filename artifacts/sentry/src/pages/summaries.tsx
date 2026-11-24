import { useEffect, useState } from "react";
import { Link } from "wouter";
import { ArrowRight, CalendarClock, ChevronLeft, ChevronRight, FileText, Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { CategoryChip, PriorityMeter, EmptyState, ErrorState, PageHeader, SkeletonRows } from "@/components/sentry/bits";
import { useEmailsData } from "@/hooks/use-sentry-data";
import { usePageMeta, useWorkspace } from "@/lib/workspace";
import { CATEGORIES, shortTime } from "@/lib/format";

export default function SummariesPage() {
  const { to } = useWorkspace();
  usePageMeta("Summaries", "Read your inbox as a briefing: one-line summaries, key points and dates.");
  const [page, setPage] = useState(1);
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  useEffect(() => {
    const t = setTimeout(() => { setSearch(text.trim()); setPage(1); }, 300);
    return () => clearTimeout(t);
  }, [text]);
  const list = useEmailsData({ sort: "recent", page, ...(search ? { search } : {}), ...(category ? { category } : {}) });
  const filtered = !!(search || category);
  const d = list.data;
  const pages = d ? Math.max(1, Math.ceil(d.total / (d.pageSize || 1))) : 1;

  return (
    <>
      <PageHeader eyebrow="Briefing" title="Summaries" description="Your inbox, read for you. Skim the gist, open only what deserves it." />
      <div className="surface p-3 mb-5 flex flex-col gap-3 md:flex-row md:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Search summaries, senders or subjects" className="pl-9 bg-background/50" data-testid="input-summaries-search" />
          {text && <button onClick={() => setText("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground" aria-label="Clear search" data-testid="button-summaries-clear-search"><X className="h-4 w-4" /></button>}
        </div>
        <Select value={category || "all"} onValueChange={(v) => { setCategory(v === "all" ? "" : v); setPage(1); }}>
          <SelectTrigger className="w-full md:w-[170px] bg-background/50" data-testid="select-summaries-category"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All categories</SelectItem>
            {CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      {list.isLoading ? <SkeletonRows rows={5} /> : list.error || !d ? <ErrorState error={list.error} onRetry={list.refetch} /> : d.items.length === 0 ? (
        <EmptyState icon={<FileText className="h-5 w-5" />} title={filtered ? "No summaries match these filters" : "No summaries yet"} body={filtered ? "Try a different search or category." : "Summaries appear once SENTRY has processed emails from your inbox."} />
      ) : (
        <>
          <ol className="relative border-l border-border ml-2 space-y-4">
            {d.items.map((e, i) => (
              <li key={e.id} className="pl-6 relative rise" style={{ animationDelay: `${i * 35}ms` }}>
                <span className="absolute -left-[5px] top-5 h-2.5 w-2.5 rounded-full border-2 border-background bg-primary" />
                <Link href={to(`/emails/${e.id}`)} className="surface surface-hover block p-4 md:p-5" data-testid={`card-summary-${e.id}`}>
                  <div className="flex flex-wrap items-center gap-2 text-[12px] text-muted-foreground">
                    <span className="font-mono">{shortTime(e.receivedAt)}</span><span>·</span><span>{e.sender}</span>
                    <span className="ml-auto flex items-center gap-3"><PriorityMeter score={e.priorityScore} /><CategoryChip category={e.category} /></span>
                  </div>
                  <h3 className="mt-1.5 text-[15px] font-medium">{e.subject}</h3>
                  <p className="text-[14px] mt-2 leading-relaxed text-foreground/85">{e.summary}</p>
                  {(e.keyPoints.length > 0 || e.importantDates.length > 0) && (
                    <div className="mt-3 grid gap-3 md:grid-cols-2">
                      {e.keyPoints.length > 0 && <ul className="space-y-1">{e.keyPoints.map((k) => <li key={k} className="text-[12.5px] text-muted-foreground before:content-['—'] before:mr-2 before:text-primary">{k}</li>)}</ul>}
                      {e.importantDates.length > 0 && <ul className="space-y-1">{e.importantDates.map((k) => <li key={k} className="text-[12.5px] flex gap-1.5"><CalendarClock className="h-3.5 w-3.5 text-signal mt-px" />{k}</li>)}</ul>}
                    </div>
                  )}
                  {e.recommendedAction && <div className="mt-3 flex items-center gap-1.5 border-t border-border pt-3 text-[13px] text-primary" data-testid={`text-summary-action-${e.id}`}><ArrowRight className="h-3.5 w-3.5 shrink-0" />{e.recommendedAction}</div>}
                </Link>
              </li>
            ))}
          </ol>
          {pages > 1 && (
            <div className="flex justify-end items-center gap-1 mt-5">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)} data-testid="button-prev-page"><ChevronLeft className="h-4 w-4" /></Button>
              <span className="px-2 font-mono text-[12px]">{page} / {pages}</span>
              <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage(page + 1)} data-testid="button-next-page"><ChevronRight className="h-4 w-4" /></Button>
            </div>
          )}
        </>
      )}
    </>
  );
}
