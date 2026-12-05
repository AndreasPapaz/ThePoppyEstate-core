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
    }
  | { status: "success" };

function venueNotificationHtml(data: WaitlistInput): string {
  const rows: [string, string | undefined][] = [
    ["Name", data.fullName],
    ["Email", data.email],
    ["Event Date", formatEventDate(data.eventDate)],
    ["Rental Type", data.rentalType],
    ["About their event", data.details],
  ];
  const rowsHtml = rows
    .filter(([, value]) => value)
    .map(([label, value]) => `<p><strong>${label}:</strong> ${value}</p>`)
    .join("\n");
  return `<h2>New VW bus waitlist signup: ${data.fullName}</h2>\n${rowsHtml}`;
}

// Deliberately does not echo the free-text field: the guest's address is unverified,
// and repeating their text would let bots use this form to mail arbitrary content.
function guestConfirmationHtml(data: WaitlistInput): string {
  const firstName = data.fullName.split(/\s+/)[0];
  return `
    <p>Hi ${firstName},</p>
    <p>You're on the waitlist for The Poppy Estate's vintage VW bus. We'll reach out as soon as bookings open.</p>
    <p><strong>Event Date:</strong> ${formatEventDate(data.eventDate)}<br />
    <strong>Rental Type:</strong> ${data.rentalType}</p>
    <p>Talk soon,<br />The Poppy Estate</p>
  `;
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

  const parsed = waitlistSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const fieldErrors: Partial<Record<keyof WaitlistInput, string>> = {};
    for (const [key, messages] of Object.entries(parsed.error.flatten().fieldErrors)) {
      if (messages?.[0]) fieldErrors[key as keyof WaitlistInput] = messages[0];
    }
    return { status: "error", fieldErrors };
  }

  const data = parsed.data;
  const safe = escapeFields(data);

  try {
    const resend = new Resend(process.env.RESEND_API_KEY);
    await sendEmail(resend, {
      from: FROM_EMAIL,
      to: VENUE_RECIPIENTS,
      replyTo: data.email,
      subject: `VW bus waitlist: ${data.fullName}`,
      html: venueNotificationHtml(safe),
    });
    await sendEmail(resend, {
      from: FROM_EMAIL,
      to: data.email,
      subject: "You're on the VW bus waitlist",
      html: guestConfirmationHtml(safe),
    });
  } catch (error) {
    console.error("Failed to send waitlist emails:", error);
    return {
      status: "error",
      message: "Something went wrong joining the waitlist. Please try again or email us directly.",
    };
  }

  return { status: "success" };
}
