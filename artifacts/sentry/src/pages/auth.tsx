import { SignIn, SignUp } from "@clerk/react";
import { Link } from "wouter";
import { CalendarClock, Gauge, ShieldCheck } from "lucide-react";
import { Wordmark } from "@/components/sentry/bits";
import { usePageMeta } from "@/lib/workspace";

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

function AuthLayout({ children, headline }: { children: React.ReactNode; headline: string }) {
  return (
    <div className="min-h-[100dvh] grid lg:grid-cols-[1.05fr_1fr] bg-background noise">
      <aside className="relative hidden lg:flex flex-col justify-between overflow-hidden border-r border-border bg-sidebar p-10">
        <div className="absolute inset-0 grid-glow" />
        <Link href="/" className="relative" data-testid="link-auth-home"><Wordmark /></Link>
        <div className="relative max-w-md">
          <div className="mono-label mb-4">Your inbox. Under control.</div>
          <h1 className="text-4xl font-semibold tracking-tight leading-[1.1]">{headline}</h1>
          <p className="text-muted-foreground mt-4 leading-relaxed">SENTRY reads your Gmail, ranks what matters, summarizes the rest and prepares replies. You approve every word. It never sends on your behalf.</p>
          <ul className="mt-8 space-y-3 text-[14px]">
            <li className="flex items-center gap-3"><Gauge className="h-4 w-4 text-primary" />Priority scores on every message</li>
            <li className="flex items-center gap-3"><CalendarClock className="h-4 w-4 text-signal" />Deadlines and dates pulled out for you</li>
            <li className="flex items-center gap-3"><ShieldCheck className="h-4 w-4 text-success" />Read and draft access only</li>
          </ul>
        </div>
        <div className="relative font-mono text-[11px] text-muted-foreground">Encrypted tokens · Delete your data any time</div>
      </aside>
      <main className="flex flex-col items-center justify-center px-4 py-10">
        <Link href="/" className="lg:hidden mb-8"><Wordmark /></Link>
        {children}
        <Link href="/" className="mt-6 text-[13px] text-muted-foreground hover:text-foreground" data-testid="link-explore-demo">Explore the demo workspace first</Link>
      </main>
    </div>
  );
}

export function SignInPage() {
  usePageMeta("Sign in", "Sign in to SENTRY and take control of your inbox.");
  // A fixed local destination preserves Gmail setup across a new browser tab.
  // Do not accept an arbitrary URL from query parameters here.
  const gmailSetup = new URLSearchParams(window.location.search).get("gmail_setup") === "1";
  return (
    <AuthLayout headline="Take control of your inbox.">
      <SignIn routing="path" path={`${basePath}/sign-in`} signUpUrl={`${basePath}/sign-up`} forceRedirectUrl={gmailSetup ? `${basePath}/onboarding?gmail=browser` : undefined} />
    </AuthLayout>
  );
}

export function SignUpPage() {
  usePageMeta("Create account", "Create a SENTRY account. Know what matters in your inbox without giving up control.");
  return (
    <AuthLayout headline="Know what matters. Skip what does not.">
      <SignUp routing="path" path={`${basePath}/sign-up`} signInUrl={`${basePath}/sign-in`} />
    </AuthLayout>
  );
}
