import { getAuth, clerkClient } from "@clerk/express";
import type { Request, Response, NextFunction } from "express";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";

declare global {
  namespace Express {
    interface Request { userId: string }
  }
}

export function currentUserId(req: Request): string | null {
  return getAuth(req).userId ?? null;
}

export async function ensureUser(userId: string) {
  const [existing] = await db.select().from(usersTable).where(eq(usersTable.id, userId));
  if (existing) return existing;
  const identity = await clerkClient.users.getUser(userId);
  const [created] = await db.insert(usersTable).values({
    id: userId,
    name: identity.fullName || identity.firstName || "",
    email: identity.emailAddresses.find((e) => e.id === identity.primaryEmailAddressId)?.emailAddress || "",
  }).onConflictDoNothing().returning();
  if (created) return created;
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId));
  return user!;
}

export async function requireUser(req: Request, res: Response, next: NextFunction) {
  const id = currentUserId(req);
  if (!id) { res.status(401).json({ error: "Sign in to access your SENTRY workspace." }); return; }
  req.userId = id;
  await ensureUser(id);
  next();
}
