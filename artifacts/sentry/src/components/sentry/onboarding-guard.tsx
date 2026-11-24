import type { ReactNode } from "react";
import { Redirect } from "wouter";
import { useGetSession, getGetSessionQueryKey } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { ErrorState, SkeletonBlock } from "@/components/sentry/bits";

/** A server-owned, per-user choice survives reloads and does not leak between accounts. */
export function OnboardingGuard({ children }: { children: ReactNode }) {
  const session = useGetSession({
    query: {
      queryKey: getGetSessionQueryKey(),
      staleTime: 0,
      refetchOnMount: "always",
      refetchOnWindowFocus: true,
      retry: 1,
    },
  });
  if (session.isLoading) {
    return (
      <main className="min-h-[100dvh] bg-background grid place-items-center p-6" aria-label="Loading your workspace">
        <div className="w-full max-w-md space-y-4">
          <SkeletonBlock className="h-12 w-2/3" />
          <SkeletonBlock className="h-36" />
        </div>
      </main>
    );
  }
  if (session.error || !session.data || !session.data.authenticated) {
    return (
      <main className="min-h-[100dvh] bg-background grid place-items-center p-6">
        <div className="max-w-lg text-center">
          <ErrorState error={session.error || new Error("We could not confirm your session. Reload the page and sign in again.")} onRetry={() => void session.refetch()} />
          <Button variant="ghost" onClick={() => window.location.reload()}>Reload SENTRY</Button>
        </div>
      </main>
    );
  }
  if (!session.data.gmailConnected && !session.data.gmailOnboardingCompleted) {
    return <Redirect to="/onboarding" replace />;
  }
  return <>{children}</>;
}
