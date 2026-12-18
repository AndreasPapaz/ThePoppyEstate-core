/** Reads a quote's event and choices from a submitted form, for the Server Actions that price it. */
import { todayInVenueTimeZone } from "@/app/contact/schema";
import { barPackages, type BarPackageId, type EventType } from "@/content/pricing";
import { clampExtraHours, validateEvent, validateSelections, type QuoteEvent, type QuoteSelections } from "./pricing";

/**
 * Reads only the visitor's event details and choices; any prices or totals in
 * the form are ignored and everything is priced on the server.
 */
export function readQuoteRequest(formData: FormData): { ok: true; event: QuoteEvent; selections: QuoteSelections } | { ok: false; message: string } {
  const field = (name: string) => {
    const value = formData.get(name);
    return typeof value === "string" ? value.trim() : "";
  };
  const guestText = field("guestCount");
  const event = {
    eventType: field("eventType"),
    eventDate: field("eventDate"),
    guestCount: /^\d{1,4}$/.test(guestText) ? Number(guestText) : NaN,
  };
  const eventErrors = validateEvent(event, todayInVenueTimeZone());
  if (eventErrors.length > 0) return { ok: false, message: eventErrors.join(" ") };

  const barPackage = field("barPackage");
  const selections: QuoteSelections = {
    ceremony: field("ceremony") === "on",
    earlyAccess: field("earlyAccess") === "on",
    extraHours: /^\d{1,2}$/.test(field("extraHours")) ? clampExtraHours(Number(field("extraHours"))) : 0,
    barPackage: barPackages.some((p) => p.id === barPackage) ? (barPackage as BarPackageId) : null,
  };
  const selectionErrors = validateSelections(selections);
  if (selectionErrors.length > 0) return { ok: false, message: selectionErrors.join(" ") };

  return { ok: true, event: { ...event, eventType: event.eventType as EventType }, selections };
}

