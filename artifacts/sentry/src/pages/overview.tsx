import { Link } from "wouter";
import { useUser } from "@clerk/react";
import { ArrowRight, CornerUpLeft, Inbox, PenLine, Siren } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, PageHeader, PriorityMeter, SkeletonBlock, SkeletonRows, StatTile } from "@/components/sentry/bits";
import { EmailRow } from "@/components/sentry/email-row";
import { DistributionBar } from "@/components/sentry/distribution";
import { GmailConnection, ProcessInboxPanel, SetupNotice } from "@/components/sentry/inbox-controls";
import { useDashboardData, useSession } from "@/hooks/use-sentry-data";
import { usePageMeta, useWorkspace } from "@/lib/workspace";
import { shortTime } from "@/lib/format";
import "./dashboard.css";

function Greeting() {
  const { user } = useUser();
  return <>{user?.firstName ? `Good to see you, ${user.firstName}` : "Your inbox, triaged"}</>;
}

export default function OverviewPage() {
  const { mode, to } = useWorkspace();
  usePageMeta(mode === "demo" ? "Product preview" : "Overview", "See what matters in your inbox: urgent mail, replies owed and drafts ready, triaged by SENTRY.");
  const dash = useDashboardData();
  const session = useSession();
  const d = dash.data;
  const focus = d?.recentEmails.filter((e) => e.category === "Urgent" || e.requiresReply).sort((a, b) => b.priorityScore - a.priorityScore)[0];

  return (
    <div className="dash">
      <div className="dash-hero">
      <PageHeader
        eyebrow={mode === "demo" ? "Demo workspace · sample data" : "Overview"}
        title={mode === "demo" ? "Your inbox. Under control." : <Greeting />}
        description={mode === "demo" ? "This is how SENTRY reads a busy inbox. Explore the sample emails, summaries and drafts. Connect your own Gmail after you sign in." : "What needs you now, and what can wait."}
        actions={mode === "demo" ? (
          <>
            <Button variant="outline" asChild><Link href="/sign-in" data-testid="link-hero-signin">Sign in</Link></Button>
            <Button asChild className="dash-cta border-transparent"><Link href="/sign-up" data-testid="link-hero-getstarted">Get started <ArrowRight className="h-4 w-4 ml-1.5" /></Link></Button>
          </>
        ) : undefined}
      />
      <div className="dash-hero-rule" />
      </div>

      {mode === "live" && session.data && <div className="mb-5 space-y-3"><SetupNotice session={session.data} /></div>}

      {dash.isLoading ? (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">{[0, 1, 2, 3].map((i) => <SkeletonBlock key={i} className="h-[112px]" />)}</div>
          <SkeletonRows rows={4} />
        </div>
      ) : dash.error || !d ? (
        <ErrorState error={dash.error} onRetry={dash.refetch} />
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatTile label="Processed" value={d.totalProcessed} hint={`Last run ${shortTime(d.lastProcessedAt)}`} icon={<Inbox className="h-3.5 w-3.5" />} testId="text-stat-processed" className="dash-stat dash-tone-coral" />
            <StatTile label="Urgent" value={d.urgentCount} hint="Act today" tone="danger" icon={<Siren className="h-3.5 w-3.5" />} delay={60} testId="text-stat-urgent" className="dash-stat dash-tone-danger" />
            <StatTile label="Replies owed" value={d.requiresReplyCount} hint="Waiting on you" tone="warning" icon={<CornerUpLeft className="h-3.5 w-3.5" />} delay={120} testId="text-stat-replies" className="dash-stat dash-tone-warning" />
            <StatTile label="Drafts" value={d.draftsCount} hint="Ready to review" tone="signal" icon={<PenLine className="h-3.5 w-3.5" />} delay={180} testId="text-stat-drafts" className="dash-stat dash-tone-signal" />
          </div>

          <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
            <div className="space-y-5 min-w-0">
              {focus && (
                <Link href={to(`/emails/${focus.id}`)} className="block surface dash-focus relative overflow-hidden p-5 rise" data-testid="card-focus-email">
                  <div className="absolute inset-y-0 left-0 w-[3px] bg-gradient-to-b from-[hsl(var(--coral))] via-primary to-signal" />
                  <div className="flex items-center justify-between">
                    <span className="mono-label dash-focus-label">Top of mind</span>
                    <PriorityMeter score={focus.priorityScore} />
                  </div>
                  <h2 className="mt-2 text-lg font-medium leading-snug">{focus.subject}</h2>
                  <p className="text-sm text-muted-foreground mt-1">{focus.sender} · {shortTime(focus.receivedAt)}</p>
                  <p className="text-[14px] mt-3 leading-relaxed">{focus.summary}</p>
                  <div className="mt-3 inline-flex items-center gap-1.5 text-[13px] dash-focus-cta">{focus.recommendedAction} <ArrowRight className="h-3.5 w-3.5" /></div>
                </Link>
              )}

              <section className="surface overflow-hidden">
                <div className="flex items-center justify-between px-4 py-3 border-b border-border dash-panel-head">
                  <h2 className="text-sm font-medium"><span className="dash-dot" />Recently analyzed</h2>
                  <Link href={to("/emails")} className="text-[12.5px] text-muted-foreground dash-link inline-flex items-center gap-1" data-testid="link-view-all-emails">View all <ArrowRight className="h-3 w-3" /></Link>
                </div>
                {d.recentEmails.length === 0 ? (
                  <div className="p-4"><EmptyState icon={<Inbox className="h-5 w-5" />} title="Nothing analyzed yet" body={session.data?.gmailConnected ? "Run the triage engine to analyze your newest emails." : "Connect Gmail, then process your inbox to see it sorted here."} /></div>
                ) : (
                  <div className="divide-y divide-border">{d.recentEmails.map((e, i) => <EmailRow key={e.id} email={e} index={i} />)}</div>
                )}
              </section>
            </div>

            <div className="space-y-5">
              <ProcessInboxPanel session={session.data} lastProcessedAt={d.lastProcessedAt} />
              <section className="surface dash-mix p-5">
                <div className="mono-label mb-4">Category mix</div>
                <DistributionBar distribution={d.distribution} />
              </section>
              <GmailConnection session={session.data} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
