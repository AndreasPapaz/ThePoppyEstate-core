"use server";

import { z } from "zod";
import { toDayNumber } from "@/lib/quote/dates";
import { quoteDates } from "@/lib/quote/quoteMeta";
import { renderMfcoPdf } from "@/lib/mfco/MfcoPdf";
import { chosenEntrees, priceMfco, validateMfco, type MfcoSelections } from "@/lib/mfco/pricing";
import { requireAdmin } from "../session";

export type MfcoPdfResult = { status: "success"; filename: string; pdf: string } | { status: "error"; message: string };

const ids = z.array(z.string().max(60)).max(50);
const requestSchema = z.object({
  guests: z.number(),
  eventDate: z.string().max(10).optional(),
  preparedFor: z.string().max(200).optional(),
  selections: z.object({
    service: z.enum(["buffet", "plated"]),
    platedSalad: z.boolean(),
    appetizers: ids,
    stations: ids,
    entree: z.string().max(60).nullable(),
    platedEntrees: ids.default([]),
    salad: z.string().max(60).nullable(),
    sides: ids,
    desserts: ids,
    quantities: z.record(z.string().max(60), z.number()),
  }),
});

export type MfcoPdfRequest = z.input<typeof requestSchema>;

/** Prices the menu again on the server and returns the PDF (base64) for download. Staff only. */
export async function createMfcoQuotePdf(request: MfcoPdfRequest): Promise<MfcoPdfResult> {
  await requireAdmin();
  const parsed = requestSchema.safeParse(request);
  if (!parsed.success) return { status: "error", message: "Something went wrong reading this quote. Reload the page and try again." };
  const { guests, selections } = parsed.data as { guests: number; selections: MfcoSelections };
  const errors = validateMfco(guests, selections);
  if (chosenEntrees(selections).length === 0) errors.push("Choose an entrée.");
  if (errors.length > 0) return { status: "error", message: errors.join(" ") };

  const eventDate = parsed.data.eventDate?.trim() || undefined;
  if (eventDate && (!/^\d{4}-\d{2}-\d{2}$/.test(eventDate) || toDayNumber(eventDate) === null)) {
    return { status: "error", message: "Enter a valid event date." };
  }
  const preparedFor = parsed.data.preparedFor?.replace(/\s+/g, " ").trim().slice(0, 100) || undefined;

  try {
    const { issuedOn } = quoteDates();
    const pdf = await renderMfcoPdf({ quote: priceMfco(guests, selections), selections, guests, eventDate, preparedFor, issuedOn });
    return { status: "success", filename: `MF-Co-Catering-Quote-${eventDate ?? issuedOn}.pdf`, pdf: pdf.toString("base64") };
  } catch (error) {
    console.error("MF+Co. quote PDF failed", error);
    return { status: "error", message: "The PDF couldn't be made. Please try again." };
  }
}
