import { useState, type ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { useClerk, useUser } from "@clerk/react";
import {
  BarChart3, FileText, Inbox, LayoutDashboard, LogOut, Menu, Moon, PenLine, Settings, Sparkles, Sun, Zap,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useWorkspace } from "@/lib/workspace";
import { useTheme } from "@/lib/theme";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Avatar, Wordmark } from "./bits";
import { SignInGate } from "./sign-in-gate";
import { useSession } from "@/hooks/use-sentry-data";

const NAV = [
  { path: "/overview", label: "Overview", icon: LayoutDashboard },
  { path: "/priority", label: "Priority", icon: Zap },
  { path: "/emails", label: "All emails", icon: Inbox },
  { path: "/summaries", label: "Summaries", icon: FileText },
  { path: "/drafts", label: "Drafts", icon: PenLine },
  { path: "/analytics", label: "Analytics", icon: BarChart3 },
  { path: "/settings", label: "Settings", icon: Settings },
];

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const { to } = useWorkspace();
  const [loc] = useLocation();
  return (
    <nav className="flex flex-col gap-0.5">
      {NAV.map((n) => {
        const href = to(n.path);
        const active = href === "/" ? loc === "/" : loc === href || loc.startsWith(`${href}/`);
        return (
          <Link
            key={n.path}
            href={href}
            onClick={onNavigate}
            data-testid={`link-nav-${n.label.toLowerCase().replace(/\s+/g, "-")}`}
            className={cn(
              "group relative flex items-center gap-3 rounded-lg px-3 py-2 text-[13.5px] transition-colors",
              active ? "bg-sidebar-accent text-sidebar-accent-foreground" : "text-sidebar-foreground/75 hover:text-sidebar-foreground hover:bg-sidebar-accent/50",
            )}
          >
            {active && <span className="absolute -left-3 top-1/2 h-4 w-[3px] -translate-y-1/2 rounded-r bg-primary" />}
            <n.icon className={cn("h-4 w-4", active ? "text-primary" : "opacity-70 group-hover:opacity-100")} />
            {n.label}
          </Link>
        );
      })}
    </nav>
  );
}

function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  return (
    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setTheme(theme === "dark" ? "light" : "dark")} data-testid="button-theme-toggle" aria-label="Toggle theme">
      {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </Button>
  );
}

function LiveIdentity() {
  const { user } = useUser();
  const { signOut } = useClerk();
  const session = useSession();
  const name = user?.fullName || session.data?.name || user?.primaryEmailAddress?.emailAddress || "You";
  return (
    <div className="flex items-center gap-2.5 rounded-xl border border-sidebar-border p-2.5">
      <Avatar name={name} />
      <div className="min-w-0 flex-1">
        <div className="truncate text-[13px] font-medium" data-testid="text-user-name">{name}</div>
        <div className="truncate text-[11px] text-muted-foreground">
          {session.data?.gmailConnected ? session.data.gmailEmail ?? "Gmail connected" : "Gmail not connected"}
        </div>
      </div>
      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => signOut({ redirectUrl: basePath || "/" })} data-testid="button-sign-out" aria-label="Sign out">
        <LogOut className="h-4 w-4" />
      </Button>
    </div>
  );
}

function DemoIdentity() {
  return (
    <div className="rounded-xl border border-primary/25 bg-primary/[0.06] p-3">
      <div className="flex items-center gap-1.5 text-[12px] font-medium text-primary"><Sparkles className="h-3.5 w-3.5" /> Demo workspace</div>
      <p className="text-[11.5px] text-muted-foreground mt-1 leading-relaxed">Sample emails only. Sign in to connect your own Gmail.</p>
      <div className="flex gap-2 mt-3">
        <Button asChild size="sm" variant="outline" className="h-7 flex-1 text-xs"><Link href="/sign-in" data-testid="link-sidebar-signin">Sign in</Link></Button>
        <Button asChild size="sm" className="h-7 flex-1 text-xs"><Link href="/sign-up" data-testid="link-sidebar-signup">Get started</Link></Button>
      </div>
    </div>
  );
}

function SidebarBody({ onNavigate }: { onNavigate?: () => void }) {
  const { mode, to } = useWorkspace();
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-5 h-16">
        <Link href={to("/overview")} onClick={onNavigate} data-testid="link-logo"><Wordmark /></Link>
        <ThemeToggle />
      </div>
      <div className="px-3 pt-2 flex-1 overflow-y-auto">
        <div className="mono-label px-3 mb-2">Workspace</div>
        <NavList onNavigate={onNavigate} />
      </div>
      <div className="p-3">{mode === "live" ? <LiveIdentity /> : <DemoIdentity />}</div>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { mode } = useWorkspace();
  const [open, setOpen] = useState(false);
  return (
    <div className="min-h-[100dvh] bg-background noise">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[248px] border-r border-sidebar-border bg-sidebar lg:block">
        <SidebarBody />
      </aside>
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-background/85 backdrop-blur px-4 lg:hidden">
        <Wordmark />
        <div className="flex items-center gap-1">
          {mode === "demo" && <Button asChild size="sm" className="h-8 text-xs"><Link href="/sign-up" data-testid="link-mobile-signup">Get started</Link></Button>}
          <Button variant="ghost" size="icon" onClick={() => setOpen(true)} data-testid="button-mobile-menu" aria-label="Open menu"><Menu className="h-5 w-5" /></Button>
        </div>
      </header>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" className="w-[272px] p-0 bg-sidebar border-sidebar-border">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SidebarBody onNavigate={() => setOpen(false)} />
        </SheetContent>
      </Sheet>
      <div className="lg:pl-[248px]">
        {mode === "demo" && (
          <div className="border-b border-primary/20 bg-primary/[0.07] px-4 md:px-8 py-2 text-[12.5px] flex flex-wrap items-center gap-x-3 gap-y-1" data-testid="banner-demo">
            <span className="inline-flex items-center gap-1.5 font-medium text-primary"><span className="h-1.5 w-1.5 rounded-full bg-primary pulse-dot" /> Product preview</span>
            <span className="text-muted-foreground">You are viewing a demo workspace with sample emails. No Gmail account is connected.</span>
            <Link href="/sign-in" className="ml-auto text-primary hover:underline" data-testid="link-banner-signin">Sign in to use your inbox</Link>
          </div>
        )}
        <main className="grid-glow min-h-[calc(100dvh-3.5rem)] lg:min-h-[100dvh]">
          <div className="mx-auto max-w-[1180px] px-4 md:px-8 py-6 md:py-9">{children}</div>
        </main>
      </div>
      <SignInGate />
    </div>
  );
}
