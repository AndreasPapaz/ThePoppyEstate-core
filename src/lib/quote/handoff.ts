/**
 * The signed hand-off from a completed inquiry to the quote builder. It carries
 * the inquiry's contact and event details so the quote can't be priced for a
 * different date or guest count than the one inquired about.
 *
 * Token format: "<base64url JSON payload>.<base64url HMAC-SHA256(secret, payload)>"
 *
 * Pure functions (no Next.js APIs) so they can be unit tested.
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { eventTypes, LEGACY_EVENT_TYPES, QUOTE_ACCESS_DAYS } from "@/content/pricing";

/** How long a hand-off can be used to save quotes: as long as the browser remembers the estimator. */
export const HANDOFF_TTL_MS = QUOTE_ACCESS_DAYS * 24 * 60 * 60 * 1000;
/** Secrets shorter than this are treated as not configured. */
export const MIN_QUOTE_SECRET_LENGTH = 32;

const handoffSchema = z.object({
  /** Name and phone are absent for a guest who toured before the estimator and came in through the private link. */
  firstName: z.string().min(1).max(50).optional(),
  lastName: z.string().min(1).max(50).optional(),
  fianceName: z.string().max(50).optional(),
  fianceLastName: z.string().max(50).optional(),
  email: z.string().email().max(254),
  phone: z.string().min(1).max(40).optional(),
  /** Links issued before the Wedding / Non-wedding split may carry an old type. */
  eventType: z.preprocess((v) => (typeof v === "string" && LEGACY_EVENT_TYPES.includes(v) ? "Non-wedding" : v), z.enum(eventTypes)),
  eventDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  guestCount: z.number().int().min(1).max(1000),
  /** How the visitor reached the estimator; absent means the inquiry form. */
  source: z.literal("tour-guest").optional(),
  /** Issued at, ms since epoch. */
  iat: z.number().int().positive(),
});

export type Handoff = z.infer<typeof handoffSchema>;
export type HandoffDetails = Omit<Handoff, "iat">;

export type HandoffResult =
  | { ok: true; handoff: Handoff }
  | { ok: false; reason: "invalid" | "expired" };

/** The signing secret from the environment, or null if it isn't set up properly. */
export function readQuoteSecret(env: Record<string, string | undefined> = process.env): string | null {
  const secret = env.QUOTE_SIGNING_SECRET ?? "";
  return secret.length >= MIN_QUOTE_SECRET_LENGTH ? secret : null;
}

const sign = (secret: string, payload: string) => createHmac("sha256", secret).update(payload).digest("base64url");

export function signHandoff(details: HandoffDetails, secret: string, now: number = Date.now()): string {
  const handoff: Handoff = handoffSchema.parse({ ...details, iat: now });
  const payload = Buffer.from(JSON.stringify(handoff)).toString("base64url");
  return `${payload}.${sign(secret, payload)}`;
}

export function verifyHandoff(token: unknown, secret: string, now: number = Date.now()): HandoffResult {
  if (typeof token !== "string" || token.length > 4096) return { ok: false, reason: "invalid" };
  const match = /^([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]{43})$/.exec(token);
  if (!match) return { ok: false, reason: "invalid" };
  const [, payload, signature] = match;
  if (!timingSafeEqual(Buffer.from(signature), Buffer.from(sign(secret, payload)))) {
    return { ok: false, reason: "invalid" };
  }
  let decoded: unknown;
  try {
    decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    return { ok: false, reason: "invalid" };
  }
  const parsed = handoffSchema.safeParse(decoded);
  if (!parsed.success) return { ok: false, reason: "invalid" };
  const age = now - parsed.data.iat;
  if (age < 0 || age > HANDOFF_TTL_MS) return { ok: false, reason: "expired" };
  return { ok: true, handoff: parsed.data };
}

