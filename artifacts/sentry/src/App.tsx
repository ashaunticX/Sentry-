import { useEffect, useRef, type ComponentType, type ReactNode } from "react";
import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { ClerkProvider, Show, useClerk } from "@clerk/react";
import { publishableKeyFromHost } from "@clerk/react/internal";
import { shadcn } from "@clerk/themes";
import { Redirect, Route, Switch, useLocation, Router as WouterRouter } from "wouter";
import { getGetSettingsQueryKey, useGetSettings } from "@workspace/api-client-react";
import { ErrorBoundary } from "@/components/error-boundary";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppShell } from "@/components/sentry/app-shell";
import { WorkspaceProvider, type Mode } from "@/lib/workspace";
import { ThemeProvider, useTheme } from "@/lib/theme";
import NotFound from "@/pages/not-found";
import OverviewPage from "@/pages/overview";
import PriorityPage from "@/pages/priority";
import EmailsPage from "@/pages/emails";
import EmailDetailPage from "@/pages/email-detail";
import SummariesPage from "@/pages/summaries";
import DraftsPage from "@/pages/drafts";
import AnalyticsPage from "@/pages/analytics";
import SettingsPage from "@/pages/settings";
import OnboardingPage from "@/pages/onboarding";
import { OnboardingGuard } from "@/components/sentry/onboarding-guard";
import { SignInPage, SignUpPage } from "@/pages/auth";

const queryClient = new QueryClient({
  defaultOptions: { queries: { refetchOnWindowFocus: false, staleTime: 20_000, retry: 1 } },
});

const clerkPubKey = publishableKeyFromHost(
  window.location.hostname,
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY,
);

const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

function stripBase(path: string): string {
  return basePath && path.startsWith(basePath)
    ? path.slice(basePath.length) || "/"
    : path;
}

if (!clerkPubKey) {
  throw new Error("Missing VITE_CLERK_PUBLISHABLE_KEY in .env file");
}

const clerkAppearance = {
  theme: shadcn,
  cssLayerName: "clerk",
  options: {
    logoPlacement: "inside" as const,
    logoLinkUrl: basePath || "/",
    logoImageUrl: `${window.location.origin}${basePath}/logo.svg`,
  },
  variables: {
    colorPrimary: "#315f43",
    colorForeground: "hsl(var(--foreground))",
    colorMutedForeground: "hsl(var(--muted-foreground))",
    colorDanger: "#EF4444",
    colorBackground: "hsl(var(--card))",
    colorInput: "hsl(var(--background))",
    colorInputForeground: "hsl(var(--foreground))",
    colorNeutral: "hsl(var(--foreground))",
    fontFamily: "'Manrope', ui-sans-serif, system-ui, sans-serif",
    borderRadius: "0.625rem",
  },
  elements: {
    rootBox: "w-full flex justify-center",
    cardBox: "bg-card border border-[hsl(var(--card-border))] rounded-2xl w-[420px] max-w-full overflow-hidden shadow-[0_24px_60px_-30px_rgba(2,6,23,0.7)]",
    card: "!shadow-none !border-0 !bg-transparent !rounded-none",
    footer: "!shadow-none !border-0 !bg-transparent !rounded-none",
    headerTitle: "text-foreground text-xl font-semibold tracking-tight",
    headerSubtitle: "text-muted-foreground",
    socialButtonsBlockButtonText: "text-foreground font-medium",
    formFieldLabel: "text-foreground text-[13px]",
    footerActionLink: "text-primary hover:text-primary",
    footerActionText: "text-muted-foreground",
    dividerText: "text-muted-foreground",
    identityPreviewEditButton: "text-primary",
    formFieldSuccessText: "text-success",
    alertText: "text-foreground",
    logoBox: "justify-center",
    logoImage: "h-10 w-10",
    socialButtonsBlockButton: "border border-border bg-background/40",
    formButtonPrimary: "bg-primary text-primary-foreground",
    formFieldInput: "bg-background border-input text-foreground",
    footerAction: "justify-center",
    dividerLine: "bg-border",
    alert: "border border-destructive/30 bg-destructive/10",
    otpCodeFieldInput: "border-input text-foreground",
    formFieldRow: "gap-3",
    main: "gap-5",
  },
};

function ClerkQueryClientCacheInvalidator() {
  const { addListener } = useClerk();
  const qc = useQueryClient();
  const prevUserIdRef = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    const unsubscribe = addListener(({ user }) => {
      const userId = user?.id ?? null;
      if (prevUserIdRef.current !== undefined && prevUserIdRef.current !== userId) {
        qc.clear();
      }
      prevUserIdRef.current = userId;
    });
    return unsubscribe;
  }, [addListener, qc]);

  return null;
}

/** Applies the saved theme preference once per signed-in session. */
function LiveThemeSync() {
  const { setTheme } = useTheme();
  const { data } = useGetSettings({ query: { queryKey: getGetSettingsQueryKey() } });
  const applied = useRef(false);
  useEffect(() => {
    if (data && !applied.current) {
      applied.current = true;
      setTheme(data.theme);
    }
  }, [data, setTheme]);
  return null;
}

function Workspace({ mode, page: Page }: { mode: Mode; page: ComponentType }) {
  return (
    <WorkspaceProvider mode={mode}>
      <AppShell>
        <Page />
      </AppShell>
    </WorkspaceProvider>
  );
}

function Protected({ page }: { page: ComponentType }) {
  return (
    <>
      <Show when="signed-in">
        <OnboardingGuard>
          <LiveThemeSync />
          <Workspace mode="live" page={page} />
        </OnboardingGuard>
      </Show>
      <Show when="signed-out">
        <Redirect to="/" />
      </Show>
    </>
  );
}

function OnboardingRoute() {
  return (
    <>
      <Show when="signed-in">
        <WorkspaceProvider mode="live">
          <LiveThemeSync />
          <OnboardingPage />
        </WorkspaceProvider>
      </Show>
      <Show when="signed-out"><Redirect to="/sign-in?gmail_setup=1" /></Show>
    </>
  );
}

function HomeRedirect() {
  return (
    <>
      <Show when="signed-in">
        <Redirect to="/overview" />
      </Show>
      <Show when="signed-out">
        <Workspace mode="demo" page={OverviewPage} />
      </Show>
    </>
  );
}

const PAGES: [string, ComponentType][] = [
  ["/overview", OverviewPage],
  ["/priority", PriorityPage],
  ["/emails", EmailsPage],
  ["/emails/:id", EmailDetailPage],
  ["/summaries", SummariesPage],
  ["/drafts", DraftsPage],
  ["/analytics", AnalyticsPage],
  ["/settings", SettingsPage],
];

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

function ClerkProviderWithRoutes() {
  const [, setLocation] = useLocation();

  return (
    <ClerkProvider
      publishableKey={clerkPubKey}
      proxyUrl={clerkProxyUrl}
      appearance={clerkAppearance}
      signInUrl={`${basePath}/sign-in`}
      signUpUrl={`${basePath}/sign-up`}
      signInFallbackRedirectUrl={`${basePath}/overview`}
      signUpFallbackRedirectUrl={`${basePath}/onboarding`}
      signUpForceRedirectUrl={`${basePath}/onboarding`}
      localization={{
        signIn: { start: { title: "Welcome back", subtitle: "Sign in to see what matters in your inbox" } },
        signUp: { start: { title: "Create your SENTRY account", subtitle: "Your inbox. Under control." } },
      }}
      routerPush={(to) => setLocation(stripBase(to))}
      routerReplace={(to) => setLocation(stripBase(to), { replace: true })}
    >
      <QueryClientProvider client={queryClient}>
        <ClerkQueryClientCacheInvalidator />
        <TooltipProvider>
          <RoutedErrorBoundary>
            <Switch>
              <Route path="/" component={HomeRedirect} />
              <Route path="/sign-in/*?" component={SignInPage} />
              <Route path="/sign-up/*?" component={SignUpPage} />
              <Route path="/onboarding" component={OnboardingRoute} />
              <Route path="/demo/overview"><Redirect to="/" /></Route>
              {PAGES.filter(([p]) => p !== "/overview").map(([p, C]) => (
                <Route key={`demo${p}`} path={`/demo${p}`}>
                  <Workspace mode="demo" page={C} />
                </Route>
              ))}
              {PAGES.map(([p, C]) => (
                <Route key={p} path={p}>
                  <Protected page={C} />
                </Route>
              ))}
              <Route component={NotFound} />
            </Switch>
          </RoutedErrorBoundary>
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </ClerkProvider>
  );
}

function App() {
  return (
    <ThemeProvider>
      <WouterRouter base={basePath}>
        <ClerkProviderWithRoutes />
      </WouterRouter>
    </ThemeProvider>
  );
}

export default App;
