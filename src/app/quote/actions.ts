"use server";

import { Resend } from "resend";
import { z } from "zod";
import { logBotSignal, readFormName, readHoneypotValue, readTimeTrap } from "@/lib/bot-protection";
import { FROM_EMAIL, sendEmail, VENUE_RECIPIENTS } from "@/lib/email";
import { guestQuoteHtml, quotePdfFilename, venueQuoteHtml, venueQuoteSubject } from "@/lib/quote/emails";
import { readQuoteSecret, verifyHandoff } from "@/lib/quote/handoff";
import { priceQuote } from "@/lib/quote/pricing";
import { readQuoteRequest } from "@/lib/quote/quoteForm";
import { quoteDates } from "@/lib/quote/quoteMeta";
import { renderQuotePdf } from "@/lib/quote/QuotePdf";
import { getRequestContext } from "@/lib/request-context";

export type SaveQuoteState =
  | { status: "idle" }
  | { status: "success"; email?: string }
  /** `accessLost`: the hand-off is expired or invalid, so the browser should forget this estimator. */
  | { status: "error"; message: string; accessLost?: true };

const TRY_AGAIN = "Something went wrong sending your quote. Please try again, or email us at hello@thepoppyestate.com.";
const RESUBMIT = "Please enter your details again to build a new quote.";

const sendToSchema = z.string().trim().email().max(254);

/** Where the visitor asked for their copy; blank means the inquiry's address. */
function readSendTo(formData: FormData, inquiryEmail: string): string | null {
  const value = formData.get("sendTo");
  if (typeof value !== "string" || value.trim() === "") return inquiryEmail;
  const parsed = sendToSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export async function saveQuote(_prevState: SaveQuoteState, formData: FormData): Promise<SaveQuoteState> {
  const formName = readFormName(formData);
  const honeypotValue = readHoneypotValue(formData);
  const timeTrap = readTimeTrap(formData);
  if (honeypotValue || timeTrap) {
    const ctx = await getRequestContext();
    if (honeypotValue) logBotSignal({ kind: "honeypot", value: honeypotValue }, formName, ctx);
    if (timeTrap) logBotSignal({ kind: "timetrap", elapsedMs: timeTrap.elapsedMs }, formName, ctx);
    return { status: "success" };
  }

  const secret = readQuoteSecret();
  if (!secret) {
    console.error("saveQuote: QUOTE_SIGNING_SECRET is not configured.");
    return { status: "error", message: TRY_AGAIN };
  }
  // The signed hand-off proves a real inquiry came first, and carries the contact details.
  const verified = verifyHandoff(formData.get("token"), secret);
  if (!verified.ok) {
    return {
      status: "error",
      message: verified.reason === "expired" ? `This quote has expired. ${RESUBMIT}` : `We couldn't verify your inquiry. ${RESUBMIT}`,
      accessLost: true,
    };
  }
  const { handoff } = verified;

  const sentTo = readSendTo(formData, handoff.email);
  if (!sentTo) return { status: "error", message: "Enter a valid email address to send your quote to." };

  const read = readQuoteRequest(formData);
  if (!read.ok) return { status: "error", message: read.message };
  const { event, selections } = read;

  const quote = priceQuote(event, selections);
  const { issuedOn, validThrough } = quoteDates();

  try {
    const pdf = await renderQuotePdf({ quote, event, details: { ...handoff, email: sentTo }, issuedOn, validThrough });
    const attachments = [{ filename: quotePdfFilename(event.eventDate), content: pdf }];
    const emailData = { handoff, event, quote, sentTo, validThrough };
    const resend = new Resend(process.env.RESEND_API_KEY);

    // Venue first, as with inquiries, so a lead is never lost if the second send fails.
    await sendEmail(resend, {
      from: FROM_EMAIL,
      to: VENUE_RECIPIENTS,
      replyTo: sentTo,
      subject: venueQuoteSubject(emailData),
      html: venueQuoteHtml(emailData),
      attachments,
    });
    await sendEmail(resend, {
      from: FROM_EMAIL,
      to: sentTo,
      subject: "Your quote from The Poppy Estate",
      html: guestQuoteHtml(emailData),
      attachments,
    });
  } catch (error) {
    console.error("Failed to send quote:", error);
    return { status: "error", message: TRY_AGAIN };
  }

  return { status: "success", email: sentTo };
}
