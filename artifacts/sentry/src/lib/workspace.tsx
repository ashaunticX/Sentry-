import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

export type Mode = "demo" | "live";

interface WorkspaceCtx {
  mode: Mode;
  /** Build a path inside the current workspace (demo routes are prefixed). */
  to: (path: string) => string;
  /** In demo mode, opens the sign-in gate and returns false. */
  requireAuth: (action: string) => boolean;
  gate: { open: boolean; action: string };
  closeGate: () => void;
}

const Ctx = createContext<WorkspaceCtx | null>(null);

export function WorkspaceProvider({ mode, children }: { mode: Mode; children: ReactNode }) {
  const [gate, setGate] = useState({ open: false, action: "" });
  const to = useCallback(
    (path: string) => {
      if (mode === "live") return path;
      if (path === "/overview") return "/";
      return `/demo${path}`;
    },
    [mode],
  );
  const requireAuth = useCallback(
    (action: string) => {
      if (mode === "live") return true;
      setGate({ open: true, action });
      return false;
    },
    [mode],
  );
  return (
    <Ctx.Provider value={{ mode, to, requireAuth, gate, closeGate: () => setGate((g) => ({ ...g, open: false })) }}>
      {children}
    </Ctx.Provider>
  );
}

export function useWorkspace() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useWorkspace outside provider");
  return c;
}

export function usePageMeta(title: string, description: string) {
  useEffect(() => {
    document.title = `${title} · SENTRY`;
    let meta = document.querySelector('meta[name="description"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.setAttribute("name", "description");
      document.head.appendChild(meta);
    }
    meta.setAttribute("content", description);
  }, [title, description]);
}
