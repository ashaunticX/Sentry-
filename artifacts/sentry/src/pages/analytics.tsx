import { useMemo, useState } from "react";
import type { ActivityPoint, GetAnalyticsDays } from "@workspace/api-client-react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { format } from "date-fns";
import { BarChart3, CornerUpLeft, Inbox, PenLine, Siren } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, PageHeader, SkeletonBlock, StatTile } from "@/components/sentry/bits";
import { useAnalyticsData } from "@/hooks/use-sentry-data";
import { usePageMeta } from "@/lib/workspace";
import { CATEGORIES, CATEGORY_STYLE } from "@/lib/format";
import { cn } from "@/lib/utils";

const RANGES: GetAnalyticsDays[] = [7, 30, 90];
/** Sum daily points into UTC weeks starting Monday. Only real activity values are summed. */
function toWeekly(points: ActivityPoint[]): ActivityPoint[] {
  const buckets = new Map<string, ActivityPoint>();
  for (const p of points) {
    const d = new Date(`${p.date.slice(0, 10)}T00:00:00Z`);
    if (Number.isNaN(+d)) continue;
    d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
    const key = d.toISOString().slice(0, 10);
    const b = buckets.get(key) ?? { date: key, processed: 0, urgent: 0, drafts: 0 };
    b.processed += p.processed; b.urgent += p.urgent; b.drafts += p.drafts;
    buckets.set(key, b);
  }
  return [...buckets.values()].sort((a, b) => a.date.localeCompare(b.date));
}
const utcDate = (d: string) => { const x = new Date(`${d.slice(0, 10)}T00:00:00Z`); return new Date(x.getUTCFullYear(), x.getUTCMonth(), x.getUTCDate()); };

const tooltipStyle = { background: "hsl(var(--popover))", border: "1px solid hsl(var(--popover-border))", borderRadius: 10, fontSize: 12, color: "hsl(var(--popover-foreground))" };

export default function AnalyticsPage() {
  usePageMeta("Analytics", "Inbox trends over time: volume processed, urgent load and drafts prepared.");
  const [days, setDays] = useState<GetAnalyticsDays>(30);
  const [view, setView] = useState<"daily" | "weekly">("daily");
  const q = useAnalyticsData(days);
  const a = q.data;
  const series = useMemo(() => (a ? (view === "weekly" ? toWeekly(a.activity) : a.activity) : []), [a, view]);
  const dist = CATEGORIES.map((c) => ({ category: c, count: a?.distribution.find((d) => d.category === c)?.count ?? 0 }));

  return (
    <>
      <PageHeader eyebrow="Signal over time" title="Analytics" description="How much mail you get, how much of it matters, and how much SENTRY drafted for you."
        actions={
          <div className="flex rounded-lg border border-border p-0.5">
            {RANGES.map((r) => (
              <Button key={r} size="sm" variant="ghost" onClick={() => setDays(r)} className={cn("h-7 px-3 font-mono text-xs", days === r && "bg-primary/15 text-primary hover:bg-primary/20")} data-testid={`button-range-${r}`}>{r}d</Button>
            ))}
          </div>
        } />
      {q.isLoading ? (
        <div className="space-y-4"><div className="grid grid-cols-2 lg:grid-cols-4 gap-3">{[0, 1, 2, 3].map((i) => <SkeletonBlock key={i} className="h-[112px]" />)}</div><SkeletonBlock className="h-[320px]" /></div>
      ) : q.error || !a ? <ErrorState error={q.error} onRetry={q.refetch} /> : a.totalProcessed === 0 ? (
        <EmptyState icon={<BarChart3 className="h-5 w-5" />} title={`No activity in the last ${days} days`} body="Charts fill in as SENTRY processes your inbox." />
      ) : (
        <div className={cn("space-y-5 transition-opacity", q.isFetching && "opacity-70")}>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatTile label="Processed" value={a.totalProcessed} hint={`${(a.totalProcessed / days).toFixed(1)} per day`} icon={<Inbox className="h-3.5 w-3.5" />} testId="text-analytics-processed" />
            <StatTile label="Urgent" value={a.urgentCount} hint={`${((a.urgentCount / a.totalProcessed) * 100).toFixed(1)}% of volume`} tone="danger" icon={<Siren className="h-3.5 w-3.5" />} testId="text-analytics-urgent" />
            <StatTile label="Needed reply" value={a.requiresReplyCount} tone="warning" icon={<CornerUpLeft className="h-3.5 w-3.5" />} testId="text-analytics-replies" />
            <StatTile label="Drafts" value={a.draftsCount} tone="signal" icon={<PenLine className="h-3.5 w-3.5" />} testId="text-analytics-drafts" />
          </div>
          <div className="surface p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-3">
                <h2 className="text-sm font-medium">{view === "weekly" ? "Weekly activity" : "Daily activity"}</h2>
                <div className="flex rounded-lg border border-border p-0.5">
                  {(["daily", "weekly"] as const).map((v) => (
                    <Button key={v} size="sm" variant="ghost" onClick={() => setView(v)} className={cn("h-6 px-2.5 text-[11px] capitalize", view === v && "bg-primary/15 text-primary hover:bg-primary/20")} data-testid={`button-view-${v}`}>{v}</Button>
                  ))}
                </div>
                {view === "weekly" && <span className="text-[11px] text-muted-foreground font-mono">UTC weeks from Monday; edge weeks may be partial</span>}
              </div>
              <div className="flex gap-4 text-[12px] text-muted-foreground">
                <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-primary" />Processed</span>
                <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-destructive" />Urgent</span>
                <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-signal" />Drafts</span>
              </div>
            </div>
            <div className="h-[280px]" data-testid="chart-activity">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={series} margin={{ left: -20, right: 6, top: 6 }}>
                  <defs>
                    <linearGradient id="gp" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="hsl(var(--chart-1))" stopOpacity={0.35} /><stop offset="100%" stopColor="hsl(var(--chart-1))" stopOpacity={0} /></linearGradient>
                  </defs>
                  <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 4" vertical={false} />
                  <XAxis dataKey="date" tickFormatter={(d: string) => format(utcDate(d), view === "weekly" || days > 30 ? "MMM d" : "d MMM")} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} minTickGap={24} />
                  <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip contentStyle={tooltipStyle} labelFormatter={(d) => (view === "weekly" ? `Week of ${format(utcDate(String(d)), "MMM d")}` : format(utcDate(String(d)), "EEE, MMM d"))} />
                  <Area type="monotone" dataKey="processed" name="Processed" stroke="hsl(var(--chart-1))" strokeWidth={2} fill="url(#gp)" />
                  <Area type="monotone" dataKey="urgent" name="Urgent" stroke="hsl(var(--chart-3))" strokeWidth={1.5} fill="transparent" />
                  <Area type="monotone" dataKey="drafts" name="Drafts" stroke="hsl(var(--chart-2))" strokeWidth={1.5} fill="transparent" strokeDasharray="4 3" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="surface p-5">
            <h2 className="text-sm font-medium mb-4">Category distribution</h2>
            <div className="h-[220px]" data-testid="chart-categories">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dist} layout="vertical" margin={{ left: 10, right: 16 }}>
                  <XAxis type="number" hide />
                  <YAxis type="category" dataKey="category" width={96} tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "hsl(var(--muted) / 0.5)" }} />
                  <Bar dataKey="count" name="Emails" radius={[0, 6, 6, 0]} barSize={18}>
                    {dist.map((d) => <Cell key={d.category} fill={CATEGORY_STYLE[d.category].hsl} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
