import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { AppError } from "./errors";

// Dedicated key; never silently use an app/session secret for token encryption.
function key() {
  const value = process.env.TOKEN_ENCRYPTION_KEY;
  if (!value || Buffer.byteLength(value) < 32) {
    throw new AppError(503, "Gmail setup requires TOKEN_ENCRYPTION_KEY with at least 32 characters in Secrets.");
  }
  return createHash("sha256").update(value).digest();
}
export function encrypt(value: string, userId: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  cipher.setAAD(Buffer.from(userId));
  const data = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map((b) => b.toString("base64url")).join(".");
}
export function decrypt(value: string, userId: string) {
  const [iv, tag, data] = value.split(".").map((v) => Buffer.from(v, "base64url"));
  if (!iv || !tag || !data) throw new AppError(409, "Gmail connection is invalid. Disconnect and reconnect Gmail.");
  const cipher = createDecipheriv("aes-256-gcm", key(), iv);
  cipher.setAAD(Buffer.from(userId));
  cipher.setAuthTag(tag);
  return Buffer.concat([cipher.update(data), cipher.final()]).toString("utf8");
}
export const hash = (value: string) => createHash("sha256").update(value).digest("hex");
