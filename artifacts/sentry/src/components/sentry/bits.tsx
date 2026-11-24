import type { ReactNode } from "react";
import type { Category } from "@workspace/api-client-react";
import { AlertTriangle, RotateCw } from "lucide-react";
import { cn } from "@/lib/utils";
import { CATEGORY_STYLE, errorMessage } from "@/lib/format";
import { Button } from "@/components/ui/button";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn("h-7 w-7", className)} fill="none" aria-hidden>
      <defs>
        <linearGradient id="sentry-g" x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop stopColor="#6366F1" />
          <stop offset="1" stopColor="#22D3EE" />
        </linearGradient>
      </defs>
      <path d="M32 8 L52 16.5 V31 C52 44 43 52 32 56 C21 52 12 44 12 31 V16.5 Z" stroke="url(#sentry-g)" strokeWidth="4" strokeLinejoin="round" />
      <path d="M22 27 L32 34 L42 27" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="32" cy="43" r="3" fill="#22D3EE" />
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <LogoMark />
      <span className="font-semibold tracking-[0.22em] text-[13px]">SENTRY</span>
    </div>
  );
}

export function CategoryChip({ category, className }: { category: Category; className?: string }) {
  const s = CATEGORY_STYLE[category] ?? CATEGORY_STYLE.Normal;
  return (
    <span data-testid={`chip-category-${category}`} className={cn("inline-flex items-center gap-1.5 rounded-md border px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap", s.chip, className)}>
      <span className={cn("h-1.5 w-1.5 rounded-full", s.dot)} />
      {category}
    </span>
  );
}

/** Five-bar signal meter that reads priority at a glance. */
export function PriorityMeter({ score, showValue = true }: { score: number; showValue?: boolean }) {
  const lit = Math.max(1, Math.ceil((score / 100) * 5));
  const tone = score >= 80 ? "bg-destructive" : score >= 55 ? "bg-primary" : score >= 30 ? "bg-signal" : "bg-muted-foreground/70";
  return (
    <div className="inline-flex items-center gap-2" title={`Priority ${score}/100`} data-testid="meter-priority">
      <div className="flex items-end gap-[2px] h-3.5">
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i} className={cn("w-[3px] rounded-[1px] transition-colors", i < lit ? tone : "bg-border")} style={{ height: `${40 + i * 15}%` }} />
        ))}
      </div>
      {showValue && <span className="font-mono text-[11px] tabular-nums text-muted-foreground w-5">{score}</span>}
    </div>
  );
}

export function PageHeader({ eyebrow, title, description, actions }: { eyebrow: string; title: ReactNode; description?: string; actions?: ReactNode }) {
  return (
    <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between mb-6 rise">
      <div>
        <div className="mono-label mb-2">{eyebrow}</div>
        <h1 className="text-2xl md:text-[28px] font-semibold tracking-tight" data-testid="text-page-title">{title}</h1>
        {description && <p className="text-sm text-muted-foreground mt-1.5 max-w-xl">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({ icon, title, body, action }: { icon: ReactNode; title: string; body: string; action?: ReactNode }) {
  return (
    <div className="surface flex flex-col items-center text-center px-6 py-14" data-testid="state-empty">
      <div className="relative mb-5">
        <div className="absolute inset-0 rounded-2xl bg-primary/20 blur-xl" />
        <div className="relative grid h-12 w-12 place-items-center rounded-2xl border border-primary/30 bg-primary/10 text-primary">{icon}</div>
      </div>
      <h3 className="font-medium">{title}</h3>
      <p className="text-sm text-muted-foreground mt-1.5 max-w-sm">{body}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry, title = "Could not load this view" }: { error: unknown; onRetry?: () => void; title?: string }) {
  return (
    <div className="surface flex flex-col items-center text-center px-6 py-12 border-destructive/30" data-testid="state-error">
      <AlertTriangle className="h-6 w-6 text-destructive mb-3" />
      <h3 className="font-medium">{title}</h3>
      <p className="text-sm text-muted-foreground mt-1 max-w-md">{errorMessage(error)}</p>
      {onRetry && (
        <Button variant="outline" size="sm" className="mt-4" onClick={onRetry} data-testid="button-retry">
          <RotateCw className="h-3.5 w-3.5 mr-1.5" /> Try again
        </Button>
      )}
    </div>
  );
}

export function SkeletonRows({ rows = 5 }: { rows?: number }) {
  return (
    <div className="surface divide-y divide-border overflow-hidden" data-testid="state-loading">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 px-4 py-4">
          <div className="h-8 w-8 rounded-full bg-muted animate-pulse" />
          <div className="flex-1 space-y-2">
            <div className="h-3 w-1/3 rounded bg-muted animate-pulse" />
            <div className="h-3 w-2/3 rounded bg-muted/70 animate-pulse" />
          </div>
          <div className="h-3 w-10 rounded bg-muted animate-pulse" />
        </div>
      ))}
    </div>
  );
}

export function SkeletonBlock({ className }: { className?: string }) {
  return <div className={cn("rounded-xl bg-muted/70 animate-pulse", className)} />;
}

export function StatTile({ label, value, hint, icon, tone = "primary", delay = 0, testId, className }: { label: string; value: ReactNode; hint?: string; icon: ReactNode; tone?: "primary" | "danger" | "signal" | "warning"; delay?: number; testId: string; className?: string }) {
  const toneCls = { primary: "text-primary bg-primary/10", danger: "text-destructive bg-destructive/10", signal: "text-signal bg-signal/10", warning: "text-warning bg-warning/10" }[tone];
  return (
    <div className={cn("surface surface-hover p-4 md:p-5 rise", className)} style={{ animationDelay: `${delay}ms` }}>
      <div className="flex items-center justify-between">
        <span className="mono-label">{label}</span>
        <span className={cn("grid h-7 w-7 place-items-center rounded-lg", toneCls)}>{icon}</span>
      </div>
      <div className="mt-3 text-3xl font-semibold tabular-nums tracking-tight" data-testid={testId}>{value}</div>
      {hint && <div className="text-xs text-muted-foreground mt-1">{hint}</div>}
    </div>
  );
}

export function Avatar({ name, className }: { name: string; className?: string }) {
  const hue = [...name].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
  return (
    <div className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-full text-[11px] font-semibold", className)} style={{ background: `hsl(${hue} 55% 55% / 0.16)`, color: `hsl(${hue} 70% 62%)` }}>
      {name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("")}
    </div>
  );
}
