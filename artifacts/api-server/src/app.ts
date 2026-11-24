import express, { type Express, type Request, type Response, type NextFunction } from "express";
import pinoHttp from "pino-http";
import helmet from "helmet";
import { clerkMiddleware } from "@clerk/express";
import { publishableKeyFromHost } from "@clerk/shared/keys";
import { CLERK_PROXY_PATH, clerkProxyMiddleware, getClerkProxyHost } from "./middlewares/clerkProxyMiddleware";
import { AppError } from "./lib/errors";
import { ZodError } from "zod/v4";
import router from "./routes";
import { logger } from "./lib/logger";

const app: Express = express();
app.set("trust proxy", 1);

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
app.use(CLERK_PROXY_PATH, clerkProxyMiddleware());
app.use(helmet({ contentSecurityPolicy: false, crossOriginEmbedderPolicy: false }));
app.use(express.json({ limit: "100kb" }));
app.use(express.urlencoded({ extended: true }));
app.use(clerkMiddleware((req) => ({
  publishableKey: publishableKeyFromHost(getClerkProxyHost(req) ?? "", process.env.CLERK_PUBLISHABLE_KEY),
})));
app.use("/api", (req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  if (!["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    const origin = req.get("origin");
    const expectedHost = getClerkProxyHost(req) || req.get("host");
    // Browser cookie mutations must be same-origin; form posts without Origin are rejected too.
    if (!origin || !expectedHost || new URL(origin).host !== expectedHost) {
      res.status(403).json({ error: "Request origin could not be verified. Reload SENTRY and try again." });
      return;
    }
    if (req.get("sec-fetch-site") === "cross-site") {
      res.status(403).json({ error: "Cross-site requests are not permitted." }); return;
    }
  }
  next();
});

app.use("/api", router);
app.use((error: unknown, req: Request, res: Response, _next: NextFunction) => {
  if (res.headersSent) return;
  if (error instanceof AppError) { res.status(error.status).json({ error: error.safeMessage }); return; }
  if (error instanceof ZodError) { res.status(400).json({ error: "Invalid request. Check the values and try again." }); return; }
  const status = (error as { response?: { status?: number }; status?: number; code?: number })?.response?.status ||
    (error as { status?: number })?.status;
  // Never log provider error objects: they can include OAuth tokens or complete email bodies.
  req.log.error({ type: error instanceof Error ? error.name : "UnknownError", status }, "Request failed");
  if (status === 401 || status === 403) { res.status(409).json({ error: "The service denied access. Reconnect Gmail or sign in again." }); return; }
  if (status === 404) { res.status(409).json({ error: "The Gmail draft or message no longer exists. Check Gmail before trying again." }); return; }
  if (status === 429) { res.status(429).json({ error: "The provider is rate-limiting requests. Wait a minute and try again." }); return; }
  res.status(500).json({ error: "SENTRY could not complete this operation. Please try again." });
});

export default app;
