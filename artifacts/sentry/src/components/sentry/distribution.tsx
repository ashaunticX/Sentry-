import type { CategoryCount } from "@workspace/api-client-react";
import { Link } from "wouter";
import { CATEGORIES, CATEGORY_STYLE } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";
import { cn } from "@/lib/utils";

export function DistributionBar({ distribution }: { distribution: CategoryCount[] }) {
  const { to } = useWorkspace();
  const counts = CATEGORIES.map((c) => ({ category: c, count: distribution.find((d) => d.category === c)?.count ?? 0 }));
  const total = counts.reduce((a, c) => a + c.count, 0);
  return (
    <div data-testid="chart-distribution">
      <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-muted gap-[2px]">
        {total > 0 && counts.filter((c) => c.count > 0).map((c) => (
          <div key={c.category} className={cn("h-full transition-all duration-700", CATEGORY_STYLE[c.category].bar)} style={{ width: `${(c.count / total) * 100}%` }} title={`${c.category}: ${c.count}`} />
        ))}
      </div>
      <div className="mt-4 grid grid-cols-1 gap-1">
        {counts.map((c) => (
          <Link key={c.category} href={to(`/emails?category=${encodeURIComponent(c.category)}`)} className="flex items-center gap-2.5 rounded-md px-2 py-1.5 text-[13px] hover:bg-secondary/60 transition-colors" data-testid={`link-category-${c.category}`}>
            <span className={cn("h-2 w-2 rounded-sm", CATEGORY_STYLE[c.category].dot)} />
            <span className="flex-1">{c.category}</span>
            <span className="font-mono text-[12px] tabular-nums text-muted-foreground">{total ? Math.round((c.count / total) * 1000) / 10 : 0}%</span>
            <span className="font-mono text-[12px] tabular-nums w-8 text-right">{c.count}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
