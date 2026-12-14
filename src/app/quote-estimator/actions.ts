"use server";

import { z } from "zod";
import { eventTypes, todayInVenueTimeZone } from "@/app/contact/schema";
import { logBotSignal, readFormName, readHoneypotValue, readTimeTrap } from "@/lib/bot-protection";
import { readQuoteSecret, signHandoff, type HandoffDetails } from "@/lib/quote/handoff";
import { getRequestContext } from "@/lib/request-context";

/**
 * The private estimator link for couples who toured before the quote builder
 * went live: no inquiry form, just the three details a quote needs.
 */
export type QuoteAccessState =
  | { status: "idle" }
  | { status: "error"; message?: string; fieldErrors?: Partial<Record<"eventType" | "email" | "eventDate" | "guestCount", string>> }
  /** `quote` is absent when the form was caught as a bot, which is shown as success. */
  | { status: "success"; quote?: { token: string; details: HandoffDetails } };

const accessSchema = z.object({
  eventType: z.enum(eventTypes, { message: "Event type is required." }),
  email: z.string().trim().email("Enter a valid email address.").max(254, "Enter a valid email address."),
  eventDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Anticipated date is required.")
    .refine((v) => !Number.isNaN(Date.parse(v)), "Enter a valid date.")
    .refine((v) => v >= todayInVenueTimeZone(), "The date can't be in the past."),
  guestCount: z
    .string()
    .trim()
    .regex(/^\d+$/, "Number of guests is required.")
    .refine((v) => Number(v) >= 1 && Number(v) <= 1000, "Enter a number of guests between 1 and 1000."),
});

export async function startTourGuestQuote(_prevState: QuoteAccessState, formData: FormData): Promise<QuoteAccessState> {
  const honeypotValue = readHoneypotValue(formData);
  const timeTrap = readTimeTrap(formData);
  if (honeypotValue || timeTrap) {
    const formName = readFormName(formData);
    const ctx = await getRequestContext();
    if (honeypotValue) logBotSignal({ kind: "honeypot", value: honeypotValue }, formName, ctx);
    if (timeTrap) logBotSignal({ kind: "timetrap", elapsedMs: timeTrap.elapsedMs }, formName, ctx);
    return { status: "success" };
  }

  const field = (name: string) => {
    const value = formData.get(name);
    return typeof value === "string" ? value : "";
  };
  const parsed = accessSchema.safeParse({ eventType: field("eventType"), email: field("email"), eventDate: field("eventDate"), guestCount: field("guestCount") });
  if (!parsed.success) {
    const errors = parsed.error.flatten().fieldErrors;
    return {
      status: "error",
      fieldErrors: { eventType: errors.eventType?.[0], email: errors.email?.[0], eventDate: errors.eventDate?.[0], guestCount: errors.guestCount?.[0] },
    };
  }

  const secret = readQuoteSecret();
  if (!secret) {
    console.error("startTourGuestQuote: QUOTE_SIGNING_SECRET is not configured.");
    return { status: "error", message: "The estimator isn't available right now. Please email us at hello@thepoppyestate.com." };
  }
  const details: HandoffDetails = {
    email: parsed.data.email,
    eventType: parsed.data.eventType,
    eventDate: parsed.data.eventDate,
    guestCount: Number(parsed.data.guestCount),
    source: "tour-guest",
  };
  return { status: "success", quote: { token: signHandoff(details, secret), details } };
}
