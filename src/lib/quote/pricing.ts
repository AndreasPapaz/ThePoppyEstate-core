/**
 * The quote pricing engine. Pure and deterministic: the quote builder runs it
 * in the browser for live totals, and the server runs it again on save, so the
 * emailed quote never trusts numbers sent from the browser.
 */
import {
  ALCOHOL_TAX_PERCENT,
  BAR_MINIMUM,
  BAR_MINIMUM_EXEMPT,
  barPackages,
  dayKindLabels,
  eventTypes,
  HOLIDAY_FEE,
  MAX_GUESTS,
  quoteCopy,
  seasons,
  venueAddOns,
  venueRentalRates,
  type BarPackageId,
  type DayKind,
  type EventType,
  type Season,
} from "@/content/pricing";
import { monthOf, toDayNumber, weekdayOf, type IsoDate } from "./dates";
import { holidayWeekendOf } from "./holidays";

export type QuoteEvent = {
  eventType: EventType;
  eventDate: IsoDate;
  guestCount: number;
};

export type QuoteSelections = {
  ceremony: boolean;
  earlyAccess: boolean;
  /** null until the visitor picks one; a saved quote requires one ("No bar" counts). */
  barPackage: BarPackageId | null;
};

export const emptySelections: QuoteSelections = {
  ceremony: false,
  earlyAccess: false,
  barPackage: null,
};

export type LineItem = {
  id: string;
  section: "venue" | "bar";
  label: string;
  /** e.g. "$39 × 150 guests". */
  detail?: string;
  amount: number;
  /** Counts toward alcohol tax. */
  taxable: boolean;
  /** Shown in bold, e.g. the bar minimum adjustment. */
  emphasis?: boolean;
};

export type VenueRental = {
  season: Season;
  dayKind: DayKind;
  /** The rate actually charged: Saturday on a holiday weekend. */
  rateDay: DayKind;
  holiday: string | null;
  amount: number;
};

export type Quote = {
  venueRental: VenueRental;
  lineItems: LineItem[];
  notes: string[];
  barMinimumAdjustment: number;
  subtotal: number;
  alcoholTax: number;
  total: number;
};

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
/** "$8,250". */
export function formatMoney(amount: number): string {
  return money.format(amount);
}

export function seasonOf(date: IsoDate): Season {
  return seasons.off.months.includes(monthOf(date)) ? "off" : "busy";
}

const DAY_KINDS: DayKind[] = ["sunday", "weekday", "weekday", "weekday", "weekday", "friday", "saturday"];

export function dayKindOf(date: IsoDate): DayKind {
  return DAY_KINDS[weekdayOf(date)];
}

/** Venue rental by season and day of week; a holiday weekend's Fri–Sun use the Saturday rate. */
export function venueRentalFor(date: IsoDate): VenueRental {
  if (toDayNumber(date) === null) throw new Error(`Invalid event date: ${date}`);
  const season = seasonOf(date);
  const dayKind = dayKindOf(date);
  const holiday = dayKind === "weekday" ? null : (holidayWeekendOf(date)?.name ?? null);
  const rateDay: DayKind = holiday ? "saturday" : dayKind;
  return { season, dayKind, rateDay, holiday, amount: venueRentalRates[season][rateDay] };
}

export function barPackageById(id: BarPackageId) {
  return barPackages.find((p) => p.id === id)!;
}

/** Problems with the event details (today = YYYY-MM-DD on venue time); empty when valid. */
export function validateEvent(event: { eventType: string; eventDate: string; guestCount: number }, today: IsoDate): string[] {
  const errors: string[] = [];
  if (!(eventTypes as readonly string[]).includes(event.eventType)) errors.push("Choose an event type.");
  if (toDayNumber(event.eventDate) === null) errors.push("Enter a valid event date.");
  else if (event.eventDate < today) errors.push("Event date can't be in the past.");
  if (!Number.isInteger(event.guestCount) || event.guestCount < 1 || event.guestCount > MAX_GUESTS) {
    errors.push(`Enter a number of guests between 1 and ${MAX_GUESTS}.`);
  }
  return errors;
}

/** Problems that stop a quote from being saved; empty when it's valid. */
export function validateSelections(selections: QuoteSelections): string[] {
  return selections.barPackage === null ? ["Choose a bar package."] : [];
}

/** Whole-dollar tax, rounded half up. */
function alcoholTaxOn(amount: number): number {
  return Math.floor((amount * ALCOHOL_TAX_PERCENT + 50) / 100);
}

export function priceQuote(event: QuoteEvent, selections: QuoteSelections): Quote {
  const guests = event.guestCount;
  const rental = venueRentalFor(event.eventDate);
  const lineItems: LineItem[] = [];
  const notes: string[] = [];

  const rentalDayLabel = rental.holiday
    ? `${dayKindLabels[rental.dayKind]} (holiday weekend: Saturday rate)`
    : dayKindLabels[rental.dayKind];
  lineItems.push({
    id: "venue-rental",
    section: "venue",
    label: "Venue rental",
    detail: `${rentalDayLabel}, ${seasons[rental.season].label.toLowerCase()}`,
    amount: rental.amount,
    taxable: false,
  });
  if (rental.holiday) {
    lineItems.push({
      id: "holiday-fee",
      section: "venue",
      label: "Holiday fee",
      detail: `${rental.holiday} weekend`,
      amount: HOLIDAY_FEE,
      taxable: false,
    });
    notes.push(`${rental.holiday} weekend dates are priced at the Saturday rate, plus a ${formatMoney(HOLIDAY_FEE)} holiday fee.`);
  }

  for (const addOn of venueAddOns) {
    if (selections[addOn.id]) {
      lineItems.push({ id: addOn.id, section: "venue", label: addOn.label, amount: addOn.price, taxable: false });
    }
  }

  let barMinimumAdjustment = 0;
  if (selections.barPackage) {
    const pkg = barPackageById(selections.barPackage);
    const packageAmount = pkg.perGuest * guests;
    lineItems.push({
      id: pkg.id,
      section: "bar",
      label: pkg.label,
      detail: pkg.perGuest > 0 ? `${formatMoney(pkg.perGuest)} × ${guests} guests` : undefined,
      amount: packageAmount,
      taxable: pkg.alcoholic,
    });
    if (!BAR_MINIMUM_EXEMPT.includes(pkg.id) && packageAmount < BAR_MINIMUM) {
      barMinimumAdjustment = BAR_MINIMUM - packageAmount;
      lineItems.push({
        id: "bar-minimum",
        section: "bar",
        label: "Bar minimum adjustment",
        detail: quoteCopy.barMinimumNote,
        amount: barMinimumAdjustment,
        taxable: pkg.alcoholic,
        emphasis: true,
      });
    }
  }

  const subtotal = lineItems.reduce((sum, item) => sum + item.amount, 0);
  const alcoholTax = alcoholTaxOn(lineItems.filter((i) => i.taxable).reduce((sum, i) => sum + i.amount, 0));
  return { venueRental: rental, lineItems, notes, barMinimumAdjustment, subtotal, alcoholTax, total: subtotal + alcoholTax };
}
