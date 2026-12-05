"use server";

import { getRequestContext } from "@/lib/request-context";
import {
  logBotSignal,
  readFormName,
  readHoneypotValue,
  readTimeTrap,
} from "@/lib/bot-protection";
import { waitlistSchema, type WaitlistInput } from "./schema";

export type WaitlistFormState =
  | { status: "idle" }
  | {
      status: "error";
      message?: string;
      fieldErrors?: Partial<Record<keyof WaitlistInput, string>>;
      /** What the visitor typed, so the form can be refilled after a failed submit. */
      values?: Partial<Record<keyof WaitlistInput, string>>;
    }
  | { status: "success" };

const FIELD_NAMES = waitlistSchema.keyof().options;

const SUBMIT_ERROR_MESSAGE =
  "Something went wrong joining the waitlist. Please try again or email us directly.";

/**
 * Appends a row to the waitlist Google Sheet through its Apps Script web app
 * (see docs/vw-waitlist-google-sheet.md). Throws on any failure.
 */
async function appendToWaitlistSheet(data: WaitlistInput): Promise<void> {
  const url = process.env.VW_WAITLIST_SHEET_URL;
  const secret = process.env.VW_WAITLIST_SHEET_SECRET;
  if (!url || !secret) {
    throw new Error("VW_WAITLIST_SHEET_URL or VW_WAITLIST_SHEET_SECRET is not set");
  }

  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      secret,
      submittedAt: new Date().toISOString(),
      fullName: data.fullName,
      email: data.email,
      phone: data.phone,
      eventDate: data.eventDate,
      rentalType: data.rentalType,
      details: data.details ?? "",
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });

  const body = await response.text();
  let result: { ok?: boolean; error?: string } | undefined;
  try {
    result = JSON.parse(body);
  } catch {
    // Apps Script returns an HTML page on errors such as a bad deployment URL.
  }
  if (!response.ok || !result?.ok) {
    throw new Error(
      `Sheet append failed (HTTP ${response.status}): ${result?.error ?? body.slice(0, 200)}`
    );
  }
}

export async function joinWaitlist(
  _prevState: WaitlistFormState,
  formData: FormData
): Promise<WaitlistFormState> {
  const formName = readFormName(formData);
  const honeypotValue = readHoneypotValue(formData);
  const timeTrap = readTimeTrap(formData);

  if (honeypotValue || timeTrap) {
    const ctx = await getRequestContext();
    if (honeypotValue) logBotSignal({ kind: "honeypot", value: honeypotValue }, formName, ctx);
    if (timeTrap) logBotSignal({ kind: "timetrap", elapsedMs: timeTrap.elapsedMs }, formName, ctx);
    return { status: "success" };
  }

  const values: Partial<Record<keyof WaitlistInput, string>> = {};
  for (const key of FIELD_NAMES) {
    const raw = formData.get(key);
    if (typeof raw === "string") values[key] = raw;
  }

  const parsed = waitlistSchema.safeParse(values);
  if (!parsed.success) {
    const fieldErrors: Partial<Record<keyof WaitlistInput, string>> = {};
    for (const [key, messages] of Object.entries(parsed.error.flatten().fieldErrors)) {
      if (messages?.[0]) fieldErrors[key as keyof WaitlistInput] = messages[0];
    }
    // Field names only: the values are personal data.
    console.warn("Waitlist signup rejected by validation:", Object.keys(fieldErrors).join(", "));
    return { status: "error", fieldErrors, values };
  }

  try {
    await appendToWaitlistSheet(parsed.data);
  } catch (error) {
    console.error("Failed to save waitlist signup:", error);
    return { status: "error", message: SUBMIT_ERROR_MESSAGE, values };
  }

  return { status: "success" };
}
