/**
 * Remembers a visitor's quote estimator in their browser after an inquiry, so
 * they can come back to it without inquiring again. Browser-safe: no Node APIs.
 *
 * Only the visitor's own copy of their signed hand-off is kept. The server still
 * verifies the token (and its expiry) on every save, so nothing stored here is trusted.
 */
import { eventTypes, QUOTE_ACCESS_DAYS } from "@/content/pricing";
import type { HandoffDetails } from "./handoff";

export const SAVED_QUOTE_KEY = "poppy-estate:quote";
export const QUOTE_ACCESS_MS = QUOTE_ACCESS_DAYS * 24 * 60 * 60 * 1000;

export type SavedQuote = { token: string; details: HandoffDetails; expiresAt: number };

type KeyValueStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** localStorage, or null where it's unavailable (server render, private mode, blocked storage). */
function browserStorage(): KeyValueStorage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

const isString = (v: unknown): v is string => typeof v === "string";
const isOptionalString = (v: unknown) => v === undefined || isString(v);

function isSavedQuote(value: unknown): value is SavedQuote {
  if (typeof value !== "object" || value === null) return false;
  const { token, details, expiresAt } = value as Record<string, unknown>;
  if (!isString(token) || typeof expiresAt !== "number" || typeof details !== "object" || details === null) return false;
  const d = details as Record<string, unknown>;
  return (
    isOptionalString(d.firstName) &&
    isOptionalString(d.lastName) &&
    isOptionalString(d.fianceName) &&
    isOptionalString(d.fianceLastName) &&
    isString(d.email) &&
    isOptionalString(d.phone) &&
    (eventTypes as readonly unknown[]).includes(d.eventType) &&
    isString(d.eventDate) &&
    typeof d.guestCount === "number"
  );
}

export function saveQuoteAccess(token: string, details: HandoffDetails, now = Date.now(), storage = browserStorage()): void {
  const saved: SavedQuote = { token, details, expiresAt: now + QUOTE_ACCESS_MS };
  try {
    storage?.setItem(SAVED_QUOTE_KEY, JSON.stringify(saved));
  } catch {
    // Storage full or blocked: the estimator still works for this visit.
  }
}

/** The remembered estimator, or null if there's none, it's expired, or it's unreadable (which also clears it). */
export function loadQuoteAccess(now = Date.now(), storage = browserStorage()): SavedQuote | null {
  try {
    const raw = storage?.getItem(SAVED_QUOTE_KEY);
    if (!raw) return null;
    const saved: unknown = JSON.parse(raw);
    if (isSavedQuote(saved) && saved.expiresAt > now) return saved;
  } catch {
    // Unreadable: fall through and clear it.
  }
  clearQuoteAccess(storage);
  return null;
}

export function clearQuoteAccess(storage = browserStorage()): void {
  try {
    storage?.removeItem(SAVED_QUOTE_KEY);
  } catch {
    // Nothing to do.
  }
}
