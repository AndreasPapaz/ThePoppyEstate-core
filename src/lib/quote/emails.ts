/** HTML for the two quote emails. Every user-supplied value is escaped here. */
import { escapeHtml } from "@/lib/email";
import { formatLongDate, type IsoDate } from "./dates";
import { contactName } from "./contact";
import type { Handoff } from "./handoff";
import { formatMoney, type Quote, type QuoteEvent } from "./pricing";

export type QuoteEmailData = {
  /** Contact details and the event as first inquired about. */
  handoff: Handoff;
  /** The event as quoted (the visitor may have changed it in the quote builder). */
  event: QuoteEvent;
  quote: Quote;
  /** Where the visitor's copy went: the inquiry's address unless they changed it. */
  sentTo: string;
  validThrough: IsoDate;
};

const fullName = (first: string, last?: string) => [first, last].filter(Boolean).join(" ");
const describeEvent = (e: Pick<QuoteEvent, "eventType" | "eventDate" | "guestCount">) =>
  `${e.eventType}, ${formatLongDate(e.eventDate)}, ${e.guestCount} guests`;

export function quotePdfFilename(eventDate: IsoDate): string {
  return `Poppy-Estate-Quote-${eventDate}.pdf`;
}

export function venueQuoteSubject({ handoff, event, quote }: QuoteEmailData): string {
  return `New quote from ${contactName(handoff)}: ${event.eventType}, ${formatLongDate(event.eventDate)}, ${formatMoney(quote.total)}`;
}

export function venueQuoteHtml({ handoff, event, quote, sentTo, validThrough }: QuoteEmailData): string {
  const fiance = handoff.fianceName || handoff.fianceLastName ? fullName(handoff.fianceName ?? "", handoff.fianceLastName) : undefined;
  const changed =
    event.eventType !== handoff.eventType || event.eventDate !== handoff.eventDate || event.guestCount !== handoff.guestCount;
  const rows: [string, string | undefined][] = [
    ["Name", handoff.firstName ? fullName(handoff.firstName, handoff.lastName) : undefined],
    ["Came from", handoff.source === "tour-guest" ? "Private quote link for guests who toured before the estimator" : undefined],
    ["Fiancé Name", fiance],
    ["Email", handoff.email],
    ["Quote sent to", sentTo.toLowerCase() !== handoff.email.toLowerCase() ? sentTo : undefined],
    ["Phone", handoff.phone],
    ["Event Type", event.eventType],
    ["Event Date", formatLongDate(event.eventDate)],
    ["Number of Guests", String(event.guestCount)],
    [handoff.source === "tour-guest" ? "They first entered" : "Their inquiry said", changed ? describeEvent(handoff) : undefined],
    ["Total", formatMoney(quote.total)],
    ["Valid through", formatLongDate(validThrough)],
  ];
  const rowsHtml = rows
    .filter(([, value]) => value)
    .map(([label, value]) => `<p><strong>${label}:</strong> ${escapeHtml(value!)}</p>`)
    .join("\n");
  const lines = quote.lineItems.map((item) => `<li>${escapeHtml(item.label)}: ${formatMoney(item.amount)}</li>`).join("\n");
  return `<h2>New quote from ${escapeHtml(contactName(handoff))}</h2>
${rowsHtml}
<p><strong>Line items:</strong></p>
<ul>
${lines}
</ul>
<p>The PDF quote they received is attached.</p>`;
}

export function guestQuoteHtml({
  handoff,
  event,
  quote,
  validThrough,
}: Pick<QuoteEmailData, "event" | "quote" | "validThrough"> & { handoff: Pick<Handoff, "firstName"> }): string {
  return `
    <p>Hi ${handoff.firstName ? escapeHtml(handoff.firstName) : "there"},</p>
    <p>Thank you for building a quote with The Poppy Estate. Your quote for ${escapeHtml(formatLongDate(event.eventDate))} is attached.</p>
    <p><strong>Total:</strong> ${formatMoney(quote.total)}<br />
    <strong>Valid through:</strong> ${escapeHtml(formatLongDate(validThrough))}</p>
    <p>This quote is an estimate, subject to date availability and a signed contract. Reply to this email or write to hello@thepoppyestate.com with any questions, or to book a tour.</p>
    <p>Talk soon,<br />The Poppy Estate</p>
  `;
}
