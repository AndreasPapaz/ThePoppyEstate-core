/**
 * Staff admin auth: one shared password, and a signed session token kept in an
 * HttpOnly cookie. Pure functions (no Next.js APIs) so they can be unit tested;
 * cookie handling lives in src/app/admin/session.ts.
 *
 * Token format: "<expiresAtMs>.<base64url HMAC-SHA256(secret, expiresAtMs)>"
 */
import { createHmac, timingSafeEqual } from "node:crypto";

export const ADMIN_SESSION_COOKIE = "poppy_admin_session";
export const ADMIN_SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
/** Secrets shorter than this are treated as not configured. */
export const MIN_SECRET_LENGTH = 32;

export type AdminAuthConfig = { password: string; secret: string };

/** Reads the admin config from the environment, or null if it isn't set up properly. */
export function readAdminConfig(env: Record<string, string | undefined> = process.env): AdminAuthConfig | null {
  const password = env.TOUR_ADMIN_PASSWORD ?? "";
  const secret = env.TOUR_ADMIN_SESSION_SECRET ?? "";
  if (!password || secret.length < MIN_SECRET_LENGTH) return null;
  return { password, secret };
}

const hmac = (secret: string, value: string) => createHmac("sha256", secret).update(value).digest();

/** Constant-time comparison of two strings (hashed first so lengths never leak). */
function safeEqual(a: string, b: string, secret: string): boolean {
  return timingSafeEqual(hmac(secret, a), hmac(secret, b));
}

export function checkPassword(attempt: string, config: AdminAuthConfig): boolean {
  return safeEqual(attempt, config.password, config.secret);
}

export function createSessionToken(config: AdminAuthConfig, now: number = Date.now()): { token: string; expiresAt: number } {
  const expiresAt = now + ADMIN_SESSION_TTL_MS;
  const payload = String(expiresAt);
  // Including the password in the key means changing the password logs everyone out.
  const signature = hmac(config.secret + config.password, payload).toString("base64url");
  return { token: `${payload}.${signature}`, expiresAt };
}

export function verifySessionToken(token: string | undefined, config: AdminAuthConfig, now: number = Date.now()): boolean {
  if (!token) return false;
  const match = /^(\d{1,16})\.([A-Za-z0-9_-]{43})$/.exec(token);
  if (!match) return false;
  const [, payload, signature] = match;
  const expected = hmac(config.secret + config.password, payload).toString("base64url");
  if (!timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return false;
  return Number(payload) > now;
}
