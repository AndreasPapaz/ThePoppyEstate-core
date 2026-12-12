import { writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { priceQuote, type QuoteEvent, type QuoteSelections } from "./pricing";
import { quoteHeading, renderQuotePdf } from "./QuotePdf";
import type { HandoffDetails } from "./handoff";

const details: HandoffDetails = {
  firstName: "Sam",
  lastName: "Rivera",
  fianceName: "Alex",
  fianceLastName: "Chen",
  email: "sam@example.com",
  phone: "(630) 555-0100",
  eventType: "Wedding",
  eventDate: "2027-06-12",
  guestCount: 150,
};
const event: QuoteEvent = { eventType: "Wedding", eventDate: "2027-06-12", guestCount: 150 };

/** Counts page objects in a react-pdf file. */
const pageCount = (pdf: Buffer) => pdf.toString("latin1").match(/\/Type\s*\/Page[^s]/g)?.length ?? 0;

async function render(e: QuoteEvent, selections: QuoteSelections, out?: string) {
  const pdf = await renderQuotePdf({
    quote: priceQuote(e, selections),
    event: e,
    details,
    quoteNumber: "PE-270612-4F3A",
    issuedOn: "2026-12-11",
    validThrough: "2026-12-18",
  });
  // Set QUOTE_PDF_OUT=/path/to/file.pdf to look at the results.
  if (out && process.env.QUOTE_PDF_OUT) writeFileSync(process.env.QUOTE_PDF_OUT.replace(/\.pdf$/, `-${out}.pdf`), pdf);
  return pdf;
}

describe("quote heading", () => {
  it("says WEDDING QUOTE for weddings", () => {
    expect(quoteHeading(event)).toBe("WEDDING QUOTE | June 12, 2027 | 150 GUESTS");
  });

  it("says EVENT QUOTE otherwise", () => {
    expect(quoteHeading({ ...event, eventType: "Non-wedding" })).toBe("EVENT QUOTE | June 12, 2027 | 150 GUESTS");
  });
});

describe("renderQuotePdf", () => {
  it("renders the worked example on one page", async () => {
    const pdf = await render(event, { ceremony: true, earlyAccess: false, extraHours: 0, barPackage: "beer-wine-liquor" }, "worked");
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(pageCount(pdf)).toBe(1);
  }, 30_000);

  it("renders a bar minimum adjustment and holiday note on one page", async () => {
    const holiday: QuoteEvent = { eventType: "Non-wedding", eventDate: "2027-05-30", guestCount: 40 };
    const pdf = await render(holiday, { ceremony: false, earlyAccess: false, extraHours: 2, barPackage: "non-alcoholic" }, "minimum");
    expect(pageCount(pdf)).toBe(1);
  }, 30_000);
});
