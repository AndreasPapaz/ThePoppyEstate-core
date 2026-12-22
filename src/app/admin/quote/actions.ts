"use server";

import { Resend } from "resend";
import { z } from "zod";
import { STAFF_QUOTE_VALID_DAYS } from "@/content/pricing";
import { FROM_EMAIL, sendEmail } from "@/lib/email";
import { toDayNumber, type IsoDate } from "@/lib/quote/dates";
import { guestQuoteHtml, quotePdfFilename } from "@/lib/quote/emails";
import {
  priceQuote,
  validateAdditions,
  validateDiscount,
  validateStaffAddOns,
  type CustomAddition,
  type StaffAddOns,
  type VenueDiscount,
} from "@/lib/quote/pricing";
import { quoteDates } from "@/lib/quote/quoteMeta";
import { readQuoteRequest } from "@/lib/quote/quoteForm";
import { renderQuotePdf } from "@/lib/quote/QuotePdf";
import { requireAdmin } from "../session";

export type StaffQuoteState =
  | { status: "idle" }
  /** `pdf` (base64) for a download; `email` when the quote was emailed. */
  | { status: "success"; filename: string; pdf?: string; email?: string }
  | { status: "error"; message: string };

const emailSchema = z.string().trim().email().max(254);

/** The staff discount from the form: null when blank, or a message when it isn't a usable number. */
function readDiscount(formData: FormData): { ok: true; discount: VenueDiscount | null } | { ok: false; message: string } {
  const raw = formData.get("discountValue");
  const text = typeof raw === "string" ? raw.trim().replace(/[$,%\s]/g, "") : "";
  if (text === "") return { ok: true, discount: null };
  if (!/^\d+(\.\d+)?$/.test(text)) return { ok: false, message: "Enter the discount as a number, like 500 or 10." };
  const discount: VenueDiscount = { kind: formData.get("discountKind") === "percent" ? "percent" : "amount", value: Number(text) };
  const errors = validateDiscount(discount);
  return errors.length > 0 ? { ok: false, message: errors.join(" ") } : { ok: true, discount };
}

const PREPARED_FOR_MAX = 100;

/** Staff's chosen valid-through date, or the default when blank. It can't be before the issue date. */
function readValidThrough(formData: FormData, issuedOn: IsoDate, defaultDate: IsoDate): { ok: true; date: IsoDate } | { ok: false; message: string } {
  const raw = formData.get("validThrough");
  const text = typeof raw === "string" ? raw.trim() : "";
  if (text === "") return { ok: true, date: defaultDate };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text) || toDayNumber(text) === null) return { ok: false, message: "Enter a valid \"valid through\" date." };
  if (text < issuedOn) return { ok: false, message: "The \"valid through\" date can't be in the past." };
  return { ok: true, date: text };
}

/** A whole number from the form; blank is 0, anything unreadable is NaN (caught by validation). */
function readCount(formData: FormData, name: string): number {
  const raw = formData.get(name);
  const text = typeof raw === "string" ? raw.trim() : "";
  if (text === "") return 0;
  return /^\d{1,5}$/.test(text) ? Number(text) : NaN;
}

/** The Additions rows: parallel lists of category, description, price and basis. Unreadable prices become NaN (caught by validation). */
function readAdditions(formData: FormData): CustomAddition[] {
  const list = (name: string) => formData.getAll(name).map((v) => (typeof v === "string" ? v : ""));
  const descriptions = list("additionDescription");
  const categories = list("additionCategory");
  const prices = list("additionPrice");
  const bases = list("additionBasis");
  const rows = descriptions.map((description, i) => ({ description: description.trim(), priceText: (prices[i] ?? "").trim(), i }));
  // Rows left completely blank are ignored.
  return rows.filter((r) => r.description !== "" || r.priceText !== "").map(({ description, i }) => {
    const priceText = (prices[i] ?? "").trim().replace(/[$,\s]/g, "");
    return {
      category: categories[i] === "alcohol" ? "alcohol" : "misc",
      description,
      price: /^\d+(\.\d{1,2})?$/.test(priceText) ? Number(priceText) : NaN,
      basis: bases[i] === "perGuest" ? "perGuest" : "flat",
    };
  });
}

function readStaffAddOns(formData: FormData): StaffAddOns {
  const on = (name: string) => formData.get(name) === "on";
  return {
    specialtyCocktail: on("specialtyCocktail"),
    customCocktail: on("customCocktail"),
    premiumLiquors: readCount(formData, "premiumLiquors"),
    dinnerWine: on("dinnerWine"),
    champagneToast: on("champagneToast"),
    customBeers: readCount(formData, "customBeers"),
    outsideCatering: on("outsideCatering"),
    // "on" or "off" when staff set the toggle; anything else follows the date.
    holidayFee: formData.get("holidayFee") === "on" ? true : formData.get("holidayFee") === "off" ? false : null,
  };
}

/**
 * Prices a staff-built quote on the server (with any venue rental discount) and
 * either returns the PDF for download or emails it to the client.
 */
export async function createStaffQuote(_prev: StaffQuoteState, formData: FormData): Promise<StaffQuoteState> {
  await requireAdmin();

  const read = readQuoteRequest(formData);
  if (!read.ok) return { status: "error", message: read.message };
  const discount = readDiscount(formData);
  if (!discount.ok) return { status: "error", message: discount.message };
  const staffAddOns = readStaffAddOns(formData);
  const addOnErrors = validateStaffAddOns(staffAddOns);
  if (addOnErrors.length > 0) return { status: "error", message: addOnErrors.join(" ") };
  const additions = readAdditions(formData);
  const additionErrors = validateAdditions(additions);
  if (additionErrors.length > 0) return { status: "error", message: additionErrors.join(" ") };

  const rawEmail = formData.get("email");
  const emailText = typeof rawEmail === "string" ? rawEmail.trim() : "";
  const parsedEmail = emailText === "" ? null : emailSchema.safeParse(emailText);
  if (parsedEmail && !parsedEmail.success) return { status: "error", message: "Enter a valid email address, or leave it blank." };
  const email = parsedEmail?.data;
  const sending = formData.get("intent") === "email";
  if (sending && !email) return { status: "error", message: "Add the client's email address to send the quote." };

  const rawName = formData.get("preparedFor");
  const preparedFor = typeof rawName === "string" ? rawName.trim().replace(/\s+/g, " ") : "";
  if (preparedFor.length > PREPARED_FOR_MAX) return { status: "error", message: `Keep "Prepared for" under ${PREPARED_FOR_MAX} characters.` };

  const { issuedOn, validThrough: defaultValidThrough } = quoteDates(new Date(), STAFF_QUOTE_VALID_DAYS);
  const valid = readValidThrough(formData, issuedOn, defaultValidThrough);
  if (!valid.ok) return { status: "error", message: valid.message };
  const validThrough = valid.date;

  const { event, selections } = read;
  const quote = priceQuote(event, selections, discount.discount, staffAddOns, additions);
  const filename = quotePdfFilename(event.eventDate);

  let pdf: Buffer;
  try {
    pdf = await renderQuotePdf({ quote, event, details: { email, preparedFor: preparedFor || undefined }, issuedOn, validThrough });
  } catch (error) {
    console.error("Failed to render staff quote:", error);
    return { status: "error", message: "Something went wrong creating the PDF. Please try again." };
  }

  if (!sending) return { status: "success", filename, pdf: pdf.toString("base64") };

  try {
    await sendEmail(new Resend(process.env.RESEND_API_KEY), {
      from: FROM_EMAIL,
      to: email!,
      replyTo: FROM_EMAIL,
      subject: "Your quote from The Poppy Estate",
      html: guestQuoteHtml({ handoff: { firstName: preparedFor || undefined }, event, quote, validThrough }),
      attachments: [{ filename, content: pdf }],
    });
  } catch (error) {
    console.error("Failed to email staff quote:", error);
    return { status: "error", message: "Something went wrong sending the email. Please try again." };
  }
  return { status: "success", filename, email };
}
