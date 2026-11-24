import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useSearch } from "wouter";
import type { ListEmailsParams, ListEmailsSort } from "@workspace/api-client-react";
import { ChevronLeft, ChevronRight, Inbox, Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { EmptyState, ErrorState, PageHeader, SkeletonRows } from "@/components/sentry/bits";
import { EmailRow } from "@/components/sentry/email-row";
import { useEmailsData } from "@/hooks/use-sentry-data";
import { usePageMeta, useWorkspace } from "@/lib/workspace";
import { CATEGORIES } from "@/lib/format";
import { cn } from "@/lib/utils";

export default function EmailsPage() {
  const { to } = useWorkspace();
  usePageMeta("All emails", "Search, filter and sort every email SENTRY has analyzed.");
  const search = useSearch();
  const [, setLocation] = useLocation();
  const sp = useMemo(() => new URLSearchParams(search), [search]);

  const category = sp.get("category") ?? "";
  const sort = (sp.get("sort") as ListEmailsSort) || "recent";
  const page = Math.max(1, Number(sp.get("page")) || 1);
  const requiresReply = sp.get("reply") === "1";
  const q = sp.get("q") ?? "";
  const [text, setText] = useState(q);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const setParams = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(search);
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    if (!("page" in patch)) next.delete("page");
    const s = next.toString();
    setLocation(to("/emails") + (s ? `?${s}` : ""), { replace: true });
  };
  const setParamsRef = useRef(setParams);
  setParamsRef.current = setParams;

  useEffect(() => {
    if (text === q) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setParamsRef.current({ q: text.trim() || null }), 300);
    return () => clearTimeout(timer.current);
  }, [text, q]);

  const params: ListEmailsParams = { sort, page, ...(q ? { search: q } : {}), ...(category ? { category } : {}), ...(requiresReply ? { requiresReply: true } : {}) };
  const list = useEmailsData(params);
  const data = list.data;
  const pages = data ? Math.max(1, Math.ceil(data.total / (data.pageSize || 1))) : 1;
  const filtered = !!(q || category || requiresReply);

  return (
    <>
      <PageHeader eyebrow="Inbox" title="All emails" description="Every analyzed message, scored and summarized." />
      <div className="surface p-3 mb-4 flex flex-col gap-3 md:flex-row md:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Search sender, subject or summary" className="pl-9 bg-background/50" data-testid="input-search" />
          {text && <button onClick={() => setText("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground" data-testid="button-clear-search" aria-label="Clear search"><X className="h-4 w-4" /></button>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select value={category || "all"} onValueChange={(v) => setParams({ category: v === "all" ? null : v })}>
            <SelectTrigger className="w-[150px] bg-background/50" data-testid="select-category"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All categories</SelectItem>
              {CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={sort} onValueChange={(v) => setParams({ sort: v === "recent" ? null : v })}>
            <SelectTrigger className="w-[130px] bg-background/50" data-testid="select-sort"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="recent">Most recent</SelectItem>
              <SelectItem value="priority">Highest priority</SelectItem>
              <SelectItem value="oldest">Oldest first</SelectItem>
            </SelectContent>
          </Select>
          <div className="flex items-center gap-2 rounded-md border border-input px-3 h-9 bg-background/50">
            <Switch id="reply" checked={requiresReply} onCheckedChange={(v) => setParams({ reply: v ? "1" : null })} data-testid="switch-requires-reply" />
            <Label htmlFor="reply" className="text-[13px] font-normal">Needs reply</Label>
          </div>
        </div>
      </div>

      {list.isLoading ? <SkeletonRows rows={6} /> : list.error || !data ? <ErrorState error={list.error} onRetry={list.refetch} /> : data.items.length === 0 ? (
        <EmptyState icon={<Inbox className="h-5 w-5" />} title={filtered ? "No emails match these filters" : "No analyzed emails yet"} body={filtered ? "Try a different search term or clear the filters." : "Process your inbox from the Overview to fill this list."}
          action={filtered ? <Button variant="outline" size="sm" onClick={() => { setText(""); setLocation(to("/emails"), { replace: true }); }} data-testid="button-clear-filters">Clear filters</Button> : undefined} />
      ) : (
        <>
          <div className={cn("surface overflow-hidden divide-y divide-border transition-opacity", list.isFetching && "opacity-70")}>
            {data.items.map((e, i) => <EmailRow key={e.id} email={e} index={i} />)}
          </div>
          <div className="flex items-center justify-between mt-4 text-[13px]">
            <span className="text-muted-foreground font-mono text-[12px]" data-testid="text-result-count">
              {(data.page - 1) * data.pageSize + 1}–{Math.min(data.page * data.pageSize, data.total)} of {data.total}
            </span>
            <div className="flex items-center gap-1">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setParams({ page: String(page - 1) })} data-testid="button-prev-page"><ChevronLeft className="h-4 w-4" /></Button>
              <span className="px-2 font-mono text-[12px]">{page} / {pages}</span>
              <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setParams({ page: String(page + 1) })} data-testid="button-next-page"><ChevronRight className="h-4 w-4" /></Button>
            </div>
          </div>
        </>
      )}
    </>
  );
}
