import { Router, type IRouter } from "express";
import healthRouter from "./health";
import sessionRouter from "./session";
import emailsRouter from "./emails";
import gmailRouter from "./gmail";
import draftsRouter from "./drafts";
import settingsRouter from "./settings";
import analyticsRouter from "./analytics";
import { requireUser } from "../middlewares/auth";
import { rateLimit } from "express-rate-limit";

const router: IRouter = Router();

router.use(healthRouter);
router.use(sessionRouter);
router.use(requireUser);
router.use(rateLimit({ windowMs: 60_000, limit: 120, keyGenerator: (req) => req.userId, standardHeaders: "draft-8", legacyHeaders: false, message: { error: "Too many requests. Please wait a minute." } }));
router.use(["/gmail/process", "/emails/:id/reply"], rateLimit({
  windowMs: 60_000, limit: 5, keyGenerator: (req) => req.userId, standardHeaders: "draft-8", legacyHeaders: false,
  message: { error: "AI processing limit reached. Please wait a minute before trying again." },
}));
router.use(emailsRouter);
router.use(gmailRouter);
router.use(draftsRouter);
router.use(settingsRouter);
router.use(analyticsRouter);

export default router;
