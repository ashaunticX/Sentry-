import {
  getGetAnalyticsQueryKey,
  getGetDashboardQueryKey,
  getGetEmailQueryKey,
  getGetSessionQueryKey,
  getGetSettingsQueryKey,
  getListDraftsQueryKey,
  getListEmailsQueryKey,
  useGetAnalytics,
  useGetDashboard,
  useGetEmail,
  useGetSession,
  useGetSettings,
  useListDrafts,
  useListEmails,
  type GetAnalyticsDays,
  type ListEmailsParams,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { useWorkspace } from "@/lib/workspace";
import { DEMO_DASHBOARD, DEMO_DRAFTS, DEMO_EMAILS, DEMO_SETTINGS, demoAnalytics, demoListEmails } from "@/lib/demo-data";

/** Uniform shape for demo or live data. Live mode never falls back to demo data. */
export interface Loadable<T> {
  data: T | undefined;
  isLoading: boolean;
  error: unknown;
  refetch: () => void;
  isFetching: boolean;
}

function demo<T>(data: T): Loadable<T> {
  return { data, isLoading: false, error: null, refetch: () => {}, isFetching: false };
}
function live<T>(q: { data: T | undefined; isLoading: boolean; error: unknown; refetch: () => unknown; isFetching: boolean }): Loadable<T> {
  return { data: q.data, isLoading: q.isLoading, error: q.error, refetch: () => void q.refetch(), isFetching: q.isFetching };
}

export function useSession() {
  const { mode } = useWorkspace();
  return useGetSession({ query: { enabled: mode === "live", queryKey: getGetSessionQueryKey() } });
}

export function useDashboardData() {
  const { mode } = useWorkspace();
  const q = useGetDashboard({ query: {
    enabled: mode === "live",
    queryKey: getGetDashboardQueryKey(),
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
  } });
  return mode === "demo" ? demo(DEMO_DASHBOARD) : live(q);
}

export function useEmailsData(params: ListEmailsParams) {
  const { mode } = useWorkspace();
  const q = useListEmails(params, { query: {
    enabled: mode === "live",
    queryKey: getListEmailsQueryKey(params),
    placeholderData: (prev) => prev,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
  } });
  return mode === "demo" ? demo(demoListEmails(params)) : live(q);
}

export function useEmailData(id: number) {
  const { mode } = useWorkspace();
  const valid = Number.isFinite(id) && id > 0;
  const q = useGetEmail(id, { query: { enabled: mode === "live" && valid, queryKey: getGetEmailQueryKey(id), retry: false } });
  if (mode === "demo") {
    const found = DEMO_EMAILS.find((e) => e.id === id);
    return { ...demo(found), error: found ? null : { status: 404, message: "Sample email not found" } } as Loadable<(typeof DEMO_EMAILS)[number]>;
  }
  return live(q);
}

export function useDraftsData() {
  const { mode } = useWorkspace();
  const q = useListDrafts({ query: { enabled: mode === "live", queryKey: getListDraftsQueryKey() } });
  return mode === "demo" ? demo(DEMO_DRAFTS) : live(q);
}

export function useAnalyticsData(days: GetAnalyticsDays) {
  const { mode } = useWorkspace();
  const params = { days };
  const q = useGetAnalytics(params, { query: { enabled: mode === "live", queryKey: getGetAnalyticsQueryKey(params), placeholderData: (prev) => prev } });
  return mode === "demo" ? demo(demoAnalytics(days)) : live(q);
}

export function useSettingsData() {
  const { mode } = useWorkspace();
  const q = useGetSettings({ query: { enabled: mode === "live", queryKey: getGetSettingsQueryKey() } });
  return mode === "demo" ? demo(DEMO_SETTINGS) : live(q);
}

/** Refresh every cache touched by inbox/draft writes. */
export function useRefreshInbox() {
  const qc = useQueryClient();
  return useCallback(() => {
    void qc.invalidateQueries({ queryKey: getGetDashboardQueryKey() });
    void qc.invalidateQueries({ queryKey: ["/api/emails"], exact: false });
    void qc.invalidateQueries({ predicate: (q) => typeof q.queryKey[0] === "string" && (q.queryKey[0] as string).startsWith("/api/emails") });
    void qc.invalidateQueries({ queryKey: getListDraftsQueryKey() });
    void qc.invalidateQueries({ predicate: (q) => q.queryKey[0] === "/api/analytics" || (typeof q.queryKey[0] === "string" && (q.queryKey[0] as string).startsWith("/api/analytics")) });
    void qc.invalidateQueries({ queryKey: getGetSessionQueryKey() });
  }, [qc]);
}
