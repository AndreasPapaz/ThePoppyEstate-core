import type { Resend } from "resend";

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Escape every string field once so email templates can interpolate safely. */
export function escapeFields<T extends Record<string, unknown>>(data: T): T {
  return Object.fromEntries(
    Object.entries(data).map(([key, value]) => [
      key,
      typeof value === "string" ? escapeHtml(value) : value,
    ])
  ) as T;
}

export const FROM_EMAIL = "hello@thepoppyestate.com";
export const VENUE_RECIPIENTS = ["hello@thepoppyestate.com", "rachel@thepoppyestate.com"];

/** MM/DD/YYYY from a YYYY-MM-DD date input value. */
export function formatEventDate(date: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) return date;
  const [, year, month, day] = match;
  return `${month}/${day}/${year}`;
}

type SendPayload = Parameters<Resend["emails"]["send"]>[0];
type SendOptions = Parameters<Resend["emails"]["send"]>[1];

/** Resend's SDK returns `{ error }` instead of throwing; surface it so callers' catch blocks see failures. */
export async function sendEmail(resend: Resend, payload: SendPayload, options?: SendOptions): Promise<void> {
  const { error } = await resend.emails.send(payload, options);
  if (error) {
    throw new Error(`Resend ${error.name}: ${error.message}`);
  }
}
