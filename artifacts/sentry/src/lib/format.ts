import { format, formatDistanceToNowStrict, isToday, isYesterday } from "date-fns";
import type { Category } from "@workspace/api-client-react";

export function shortTime(iso: string | null | undefined) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(+d)) return "—";
  if (isToday(d)) return format(d, "h:mm a");
  if (isYesterday(d)) return "Yesterday";
  return format(d, "MMM d");
}
export function longTime(iso: string | null | undefined) {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(+d) ? "—" : format(d, "EEE, MMM d yyyy · h:mm a");
}
export function relative(iso: string | null | undefined) {
  if (!iso) return "never";
  const d = new Date(iso);
  return Number.isNaN(+d) ? "—" : `${formatDistanceToNowStrict(d)} ago`;
}
export function bytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}
export function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("") || "?";
}

export const CATEGORIES: Category[] = ["Urgent", "Important", "Normal", "Low Priority", "Promotional"];

export const CATEGORY_STYLE: Record<Category, { dot: string; chip: string; bar: string; hsl: string }> = {
  Urgent: { dot: "bg-destructive", chip: "text-destructive bg-destructive/10 border-destructive/25", bar: "bg-destructive", hsl: "hsl(var(--chart-3))" },
  Important: { dot: "bg-primary", chip: "text-primary bg-primary/10 border-primary/25", bar: "bg-primary", hsl: "hsl(var(--chart-1))" },
  Normal: { dot: "bg-signal", chip: "text-signal bg-signal/10 border-signal/25", bar: "bg-signal", hsl: "hsl(var(--chart-2))" },
  "Low Priority": { dot: "bg-muted-foreground", chip: "text-muted-foreground bg-muted border-border", bar: "bg-muted-foreground/60", hsl: "hsl(var(--muted-foreground))" },
  Promotional: { dot: "bg-warning", chip: "text-warning bg-warning/10 border-warning/25", bar: "bg-warning", hsl: "hsl(var(--chart-4))" },
};

export function errorMessage(err: unknown, fallback = "Something went wrong.") {
  if (!err) return fallback;
  const e = err as { data?: unknown; message?: string };
  const data = e.data as Record<string, unknown> | null | undefined;
  if (data && typeof data === "object") {
    const m = data.message ?? data.error ?? data.detail;
    if (typeof m === "string" && m.trim()) return m;
  }
  return e.message || fallback;
}
export function errorStatus(err: unknown): number | undefined {
  return (err as { status?: number } | null)?.status;
}
