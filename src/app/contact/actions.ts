"use server";

import { headers } from "next/headers";
import { Resend } from "resend";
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
  | { status: "success" };

const FROM_EMAIL = "hello@thepoppyestate.com";
const VENUE_RECIPIENTS = ["hello@thepoppyestate.com", "rachel@thepoppyestate.com"];
/** Only these forms show a Promo Code field; anything else sending one is ignored. */
const PROMO_FORMS = new Set(["promo-inquire"]);

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Escape every string field once so the email templates can interpolate safely. */
function escapeInquiry(data: InquiryInput): InquiryInput {
  return Object.fromEntries(
    Object.entries(data).map(([key, value]) => [
      key,
      typeof value === "string" ? escapeHtml(value) : value,
    ])
  ) as InquiryInput;
}

function formatEventDate(date: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) return date;
  const [, year, month, day] = match;
  return `${month}/${day}/${year}`;
}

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

function venueNotificationHtml(data: InquiryInput): string {
  const rows: [string, string | undefined][] = [
    ["Name", `${data.firstName} ${data.lastName}`],
    ["Email", data.email],
    ["Phone", data.phone],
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
    <p><strong>Event Name:</strong> ${data.eventName || "—"}</p>
    <p><strong>Event Date:</strong> ${data.eventDate ? formatEventDate(data.eventDate) : "—"}</p>
    <p><strong>Number of Guests:</strong> ${data.guestCount || "—"}</p>
    ${data.promoCode ? `<p><strong>Promo Code:</strong> ${data.promoCode}</p>` : ""}
    <p><strong>Message:</strong> ${data.message || "—"}</p>
    <p>Talk soon,<br />The Poppy Estate</p>
  `;
}

async function getRequestContext() {
  const headerStore = await headers();
  const forwarded = headerStore.get("x-forwarded-for");
  const ip =
    forwarded?.split(",")[0]?.trim() ||
    headerStore.get("x-real-ip") ||
    headerStore.get("x-vercel-forwarded-for") ||
    "unknown";
  const userAgent = headerStore.get("user-agent") || "unknown";
  return { ip, userAgent };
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
  const safe = escapeInquiry(data);

  try {
    const resend = new Resend(process.env.RESEND_API_KEY);
    await resend.emails.send({
      from: FROM_EMAIL,
      to: VENUE_RECIPIENTS,
      subject: `New inquiry from ${data.firstName} ${data.lastName}`,
      html: venueNotificationHtml(safe),
    });

    await resend.emails.send({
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

  return { status: "success" };
}
