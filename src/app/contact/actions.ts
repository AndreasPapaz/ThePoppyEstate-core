"use server";

import { Resend } from "resend";
import {
  escapeFields,
  formatEventDate,
  FROM_EMAIL,
  sendEmail,
  VENUE_RECIPIENTS,
} from "@/lib/email";
import { getRequestContext } from "@/lib/request-context";
import { readQuoteSecret, signHandoff, type HandoffDetails } from "@/lib/quote/handoff";
import type { InquiryInput } from "./schema";
import { inquirySchema } from "./schema";
import {
  logBotSignal,
  readFormName,
  readHoneypotValue,
  readTimeTrap,
} from "@/lib/bot-protection";

export type InquiryFormState =
  | { status: "idle" }
  | { status: "error"; message?: string; fieldErrors?: Partial<Record<keyof InquiryInput, string>> }
  /** `quote` is present only for a real (non-bot) inquiry when quotes are configured. */
  | { status: "success"; quote?: { token: string; details: HandoffDetails } };

/** Only these forms show a Promo Code field; anything else sending one is ignored. */
const PROMO_FORMS = new Set(["promo-inquire"]);

function formatFieldErrors(
  fieldErrors: Partial<Record<keyof InquiryInput, string[]>>
): Partial<Record<keyof InquiryInput, string>> {
  const formatted: Partial<Record<keyof InquiryInput, string>> = {};
  for (const key of Object.keys(fieldErrors) as (keyof InquiryInput)[]) {
    const messages = fieldErrors[key];
    if (messages && messages.length > 0) {
      formatted[key] = messages[0];
    }
  }
  return formatted;
}

/** "Alex Chen", "Alex", or undefined when neither fiancé field was filled in. */
function fianceFullName(data: InquiryInput): string | undefined {
  return [data.fianceName, data.fianceLastName].filter(Boolean).join(" ") || undefined;
}

function venueNotificationHtml(data: InquiryInput): string {
  const rows: [string, string | undefined][] = [
    ["Name", `${data.firstName} ${data.lastName}`],
    ["Fiancé Name", fianceFullName(data)],
    ["Email", data.email],
    ["Phone", data.phone],
    ["Event Type", data.eventType],
    ["Event Name", data.eventName],
    ["Event Date", formatEventDate(data.eventDate)],
    ["Number of Guests", data.guestCount],
    ["Promo Code", data.promoCode],
    ["How they heard about us", data.hearAboutUs],
    ["Message", data.message],
  ];
  const rowsHtml = rows
    .filter(([, value]) => value)
    .map(([label, value]) => `<p><strong>${label}:</strong> ${value}</p>`)
    .join("\n");
  return `<h2>New inquiry from ${data.firstName} ${data.lastName}</h2>\n${rowsHtml}`;
}

function guestConfirmationHtml(data: InquiryInput): string {
  return `
    <p>Hi ${data.firstName},</p>
    <p>Thank you for reaching out to The Poppy Estate. We've received your inquiry and will be in touch soon.</p>
    <p>Here's what you sent us:</p>
    ${fianceFullName(data) ? `<p><strong>Fiancé Name:</strong> ${fianceFullName(data)}</p>` : ""}
    <p><strong>Event Type:</strong> ${data.eventType}</p>
    <p><strong>Event Name:</strong> ${data.eventName || "—"}</p>
    <p><strong>Event Date:</strong> ${data.eventDate ? formatEventDate(data.eventDate) : "—"}</p>
    <p><strong>Number of Guests:</strong> ${data.guestCount || "—"}</p>
    ${data.promoCode ? `<p><strong>Promo Code:</strong> ${data.promoCode}</p>` : ""}
    <p><strong>Message:</strong> ${data.message || "—"}</p>
    <p>Talk soon,<br />The Poppy Estate</p>
  `;
}

export async function submitInquiry(
  _prevState: InquiryFormState,
  formData: FormData
): Promise<InquiryFormState> {
  const formName = readFormName(formData);
  const honeypotValue = readHoneypotValue(formData);
  const timeTrap = readTimeTrap(formData);

  if (honeypotValue || timeTrap) {
    const ctx = await getRequestContext();
    if (honeypotValue) {
      logBotSignal({ kind: "honeypot", value: honeypotValue }, formName, ctx);
    }
    if (timeTrap) {
      logBotSignal({ kind: "timetrap", elapsedMs: timeTrap.elapsedMs }, formName, ctx);
    }
    return { status: "success" };
  }

  const raw = Object.fromEntries(formData);
  const parsed = inquirySchema.safeParse(raw);

  if (!parsed.success) {
    return {
      status: "error",
      fieldErrors: formatFieldErrors(parsed.error.flatten().fieldErrors),
    };
  }

  const data = parsed.data;
  if (!PROMO_FORMS.has(formName)) {
    delete data.promoCode;
  }
  const safe = escapeFields(data);

  try {
    const resend = new Resend(process.env.RESEND_API_KEY);
    await sendEmail(resend, {
      from: FROM_EMAIL,
      to: VENUE_RECIPIENTS,
      subject: `New inquiry from ${data.firstName} ${data.lastName}`,
      html: venueNotificationHtml(safe),
    });

    await sendEmail(resend, {
      from: FROM_EMAIL,
      to: data.email,
      subject: "We received your inquiry",
      html: guestConfirmationHtml(safe),
    });
  } catch (error) {
    console.error("Failed to send inquiry emails:", error);
    return {
      status: "error",
      message: "Something went wrong sending your inquiry. Please try again or email us directly.",
    };
  }

  return { status: "success", quote: quoteHandoff(data) };
}

/** Signs the inquiry's details for the quote builder, or undefined when quotes aren't configured. */
function quoteHandoff(data: InquiryInput): { token: string; details: HandoffDetails } | undefined {
  const secret = readQuoteSecret();
  if (!secret) {
    console.warn("[quote] QUOTE_SIGNING_SECRET is missing or shorter than 32 characters, so no instant quote was offered.");
    return undefined;
  }
  const details: HandoffDetails = {
    firstName: data.firstName,
    lastName: data.lastName,
    fianceName: data.fianceName,
    fianceLastName: data.fianceLastName,
    email: data.email,
    phone: data.phone,
    eventType: data.eventType,
    eventDate: data.eventDate,
    guestCount: Number(data.guestCount),
  };
  try {
    return { token: signHandoff(details, secret), details };
  } catch (error) {
    // The inquiry was still sent; just don't offer a quote.
    console.error("Failed to sign quote hand-off:", error);
    return undefined;
  }
}
