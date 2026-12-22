/**
 * The quote pricing engine. Pure and deterministic: the quote builder runs it
 * in the browser for live totals, and the server runs it again on save, so the
 * emailed quote never trusts numbers sent from the browser.
 */
import {
  ALCOHOL_TAX_PERCENT,
  barMinimums,
  barPackages,
  dayKindLabels,
  eventTypes,
  EXTRA_HOUR_RATE,
  HOLIDAY_FEE,
  isWedding,
  MAX_EXTRA_HOURS,
  MAX_GUESTS,
  OUTSIDE_CATERING_FEE,
  nonWeddingRentalRates,
  seasons,
  staffBarAddOns,
  venueAddOns,
  venueRentalRates,
  type BarPackageId,
  type DayKind,
  type EventType,
  type Season,
} from "@/content/pricing";
import { monthOf, toDayNumber, weekdayOf, type IsoDate } from "./dates";
import { holidayOn, holidayWeekendOf } from "./holidays";

export type QuoteEvent = {
  eventType: EventType;
  eventDate: IsoDate;
  guestCount: number;
};

export type QuoteSelections = {
  /** Weddings only. */
  ceremony: boolean;
  /** Weddings only. */
  earlyAccess: boolean;
  /** Non-wedding events only: hours beyond the 3-hour rental, 0–MAX_EXTRA_HOURS. */
  extraHours: number;
  /** null until the visitor picks one; a saved quote requires one. */
  barPackage: BarPackageId | null;
};

export const emptySelections: QuoteSelections = {
  ceremony: false,
  earlyAccess: false,
  extraHours: 0,
  barPackage: null,
};

/** Bar add-ons only the staff quote builder offers; see `staffBarAddOns` for prices and rules. */
export type StaffAddOns = {
  specialtyCocktail: boolean;
  customCocktail: boolean;
  /** How many premium liquors, 0–staffBarAddOns.premiumLiquor.maxLiquors. */
  premiumLiquors: number;
  dinnerWine: boolean;
  champagneToast: boolean;
  /** Number of custom beers: 0, or at least the 24-beer minimum. Weddings only. */
  customBeers: number;
  /** The flat outside catering fee (a venue fee, not a bar add-on). */
  outsideCatering: boolean;
  /**
   * The holiday fee: true adds it to any date or event, false waives it, and null
   * follows the date (added for weddings on a holiday weekend).
   */
  holidayFee: boolean | null;
};

/** A line staff type in themselves under "Additions". */
export type CustomAddition = {
  /** Alcohol is taxed and counts toward the bar minimum; Misc. is neither. */
  category: "alcohol" | "misc";
  description: string;
  /** Dollars, cents allowed; each line is rounded to whole dollars. */
  price: number;
  /** Price per guest, or a flat fee. */
  basis: "perGuest" | "flat";
};

export const MAX_ADDITIONS = 25;
export const MAX_ADDITION_DESCRIPTION = 100;
const MAX_ADDITION_PRICE = 1_000_000;

/** Problems with the staff additions; empty when they're all valid. */
export function validateAdditions(additions: CustomAddition[]): string[] {
  const errors: string[] = [];
  if (additions.length > MAX_ADDITIONS) errors.push(`Add at most ${MAX_ADDITIONS} items.`);
  additions.forEach((item, i) => {
    const n = `Item ${i + 1}`;
    if (item.description.trim() === "") errors.push(`${n}: add a description.`);
    else if (item.description.length > MAX_ADDITION_DESCRIPTION) errors.push(`${n}: keep the description under ${MAX_ADDITION_DESCRIPTION} characters.`);
    if (!Number.isFinite(item.price) || item.price < 0 || item.price > MAX_ADDITION_PRICE) errors.push(`${n}: enter a price of 0 or more.`);
  });
  return errors;
}

function additionLine(item: CustomAddition, index: number, guests: number): LineItem {
  const perGuest = item.basis === "perGuest";
  const priceText = Number.isInteger(item.price) ? formatMoney(item.price) : `$${item.price.toFixed(2)}`;
  return {
    id: `addition-${index + 1}`,
    section: item.category === "alcohol" ? "bar" : "other",
    label: item.description.trim(),
    detail: perGuest ? `${priceText} × ${guests} guests` : undefined,
    amount: Math.round(perGuest ? item.price * guests : item.price),
    taxable: item.category === "alcohol",
  };
}

export const emptyStaffAddOns: StaffAddOns = {
  specialtyCocktail: false,
  customCocktail: false,
  premiumLiquors: 0,
  dinnerWine: false,
  champagneToast: false,
  customBeers: 0,
  outsideCatering: false,
  holidayFee: null,
};

/**
 * A staff discount: a dollar amount, or a percentage. It applies to the venue
 * rental plus the Ceremony + Rehearsal and Early Access add-ons, and nothing else
 * (not the holiday fee, extra hours, or bar).
 */
export type VenueDiscount = { kind: "amount" | "percent"; value: number };

export type LineItem = {
  id: string;
  /** "other": staff's Misc. additions. */
  section: "venue" | "bar" | "other";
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
  /** Only weddings are priced by season. */
  season: Season;
  dayKind: DayKind;
  /** The rate actually charged: Saturday on a holiday weekend or holiday. */
  rateDay: DayKind;
  holiday: string | null;
  /** True when the date is the holiday itself on a weekday, rather than its Friday–Sunday weekend. */
  holidayDay: boolean;
  amount: number;
};

export type Quote = {
  venueRental: VenueRental;
  lineItems: LineItem[];
  notes: string[];
  barMinimumAdjustment: number;
  /** Dollars taken off the venue rental and venue add-ons (0 without a discount). */
  venueDiscount: number;
  subtotal: number;
  alcoholTax: number;
  total: number;
  /** True when staff turned the holiday fee off: the quote and PDF then don't mention it. */
  holidayFeeWaived: boolean;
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

/**
 * Venue rental by event type and day of week (and season, for weddings);
 * a holiday weekend's Fri–Sun use the Saturday rate.
 */
export function venueRentalFor(date: IsoDate, eventType: EventType): VenueRental {
  if (toDayNumber(date) === null) throw new Error(`Invalid event date: ${date}`);
  const season = seasonOf(date);
  const dayKind = dayKindOf(date);
  // Fri–Sun of a holiday weekend, or a holiday that falls on a weekday.
  const holidayDay = dayKind === "weekday";
  const holiday = (holidayDay ? holidayOn(date) : holidayWeekendOf(date))?.name ?? null;
  const rateDay: DayKind = holiday ? "saturday" : dayKind;
  const amount = isWedding(eventType) ? venueRentalRates[season][rateDay] : nonWeddingRentalRates[rateDay];
  return { season, dayKind, rateDay, holiday, holidayDay: holiday !== null && holidayDay, amount };
}

/** A whole number of extra hours within 0–MAX_EXTRA_HOURS; anything else counts as 0. */
export function clampExtraHours(hours: number): number {
  return Number.isInteger(hours) && hours >= 0 && hours <= MAX_EXTRA_HOURS ? hours : 0;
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

/** "Added to meet the $3,500 bar minimum". */
export function barMinimumNote(eventType: EventType): string {
  return `Added to meet the ${formatMoney(barMinimums[eventType])} bar minimum`;
}

/** Whole-dollar tax, rounded half up. */
function alcoholTaxOn(amount: number): number {
  return Math.floor((amount * ALCOHOL_TAX_PERCENT + 50) / 100);
}

/** Problems with a staff discount; empty when it's valid. */
export function validateDiscount(discount: VenueDiscount | null): string[] {
  if (!discount) return [];
  if (!Number.isFinite(discount.value) || discount.value < 0) return ["Enter a discount of 0 or more."];
  if (discount.kind === "percent" && discount.value > 100) return ["A percentage discount can't be more than 100%."];
  return [];
}

/** Whole dollars off the discountable amount, never more than that amount. */
export function venueDiscountOn(discountable: number, discount: VenueDiscount | null): number {
  if (!discount || validateDiscount(discount).length > 0) return 0;
  const raw = discount.kind === "percent" ? (discountable * discount.value) / 100 : discount.value;
  return Math.min(discountable, Math.round(raw));
}

/** "a", "a and b", "a, b and c". */
const listOf = (items: string[]) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`);

/** e.g. "10% off venue rental and Ceremony + Rehearsal", or "$500 off venue rental". */
function discountDetail(discount: VenueDiscount, appliesTo: string[]): string {
  return `${discount.kind === "percent" ? `${discount.value}%` : formatMoney(discount.value)} off ${listOf(appliesTo)}`;
}

/** Which staff add-ons the event and bar package allow. */
export function staffAddOnAvailability(eventType: EventType, barPackage: BarPackageId | null) {
  const fullBar = barPackage === "beer-wine-liquor";
  return {
    specialtyCocktail: fullBar,
    customCocktail: fullBar,
    premiumLiquor: fullBar,
    dinnerWine: barPackage !== null,
    champagneToast: barPackage !== null,
    customBeer: isWedding(eventType),
  };
}

/** Per-guest price of dinner wine or champagne toast for a bar package. */
export function pourPrice(item: "dinnerWine" | "champagneToast", barPackage: BarPackageId): number {
  const prices = staffBarAddOns[item].perGuest;
  return barPackageById(barPackage).alcoholic ? prices.withAlcohol : prices.byob;
}

/** Problems with the staff add-ons; empty when they're valid. Add-ons the package doesn't allow are simply left off. */
export function validateStaffAddOns(addOns: StaffAddOns | null): string[] {
  if (!addOns) return [];
  const errors: string[] = [];
  const { premiumLiquor, customBeer } = staffBarAddOns;
  if (!Number.isInteger(addOns.premiumLiquors) || addOns.premiumLiquors < 0 || addOns.premiumLiquors > premiumLiquor.maxLiquors) {
    errors.push(`Enter between 0 and ${premiumLiquor.maxLiquors} premium liquors.`);
  }
  if (!Number.isInteger(addOns.customBeers) || addOns.customBeers < 0 || addOns.customBeers > customBeer.maximum) {
    errors.push("Enter a whole number of custom beers.");
  } else if (addOns.customBeers > 0 && addOns.customBeers < customBeer.minimum) {
    errors.push(`Your own beer has a ${customBeer.minimum}-beer minimum.`);
  }
  return errors;
}

/** Line items for the staff add-ons the event and package allow. */
function staffAddOnLines(event: QuoteEvent, barPackage: BarPackageId, addOns: StaffAddOns): LineItem[] {
  if (validateStaffAddOns(addOns).length > 0) return [];
  const guests = event.guestCount;
  const allowed = staffAddOnAvailability(event.eventType, barPackage);
  const perGuestLine = (id: string, label: string, perGuest: number): LineItem => ({
    id,
    section: "bar",
    label,
    detail: `${formatMoney(perGuest)} × ${guests} guests`,
    amount: perGuest * guests,
    taxable: true,
  });
  const lines: LineItem[] = [];
  const { specialtyCocktail, customCocktail, premiumLiquor, dinnerWine, champagneToast, customBeer } = staffBarAddOns;
  if (addOns.specialtyCocktail && allowed.specialtyCocktail) lines.push(perGuestLine("specialty-cocktail", specialtyCocktail.label, specialtyCocktail.perGuest));
  if (addOns.customCocktail && allowed.customCocktail) lines.push(perGuestLine("custom-cocktail", customCocktail.label, customCocktail.perGuest));
  if (addOns.premiumLiquors > 0 && allowed.premiumLiquor) {
    const count = addOns.premiumLiquors;
    lines.push({
      id: "premium-liquor",
      section: "bar",
      label: premiumLiquor.label,
      detail: `${formatMoney(premiumLiquor.perGuestPerLiquor)} × ${guests} guests × ${count} ${count === 1 ? "liquor" : "liquors"}`,
      amount: premiumLiquor.perGuestPerLiquor * guests * count,
      taxable: true,
    });
  }
  if (addOns.dinnerWine && allowed.dinnerWine) lines.push(perGuestLine("dinner-wine", dinnerWine.label, pourPrice("dinnerWine", barPackage)));
  if (addOns.champagneToast && allowed.champagneToast) lines.push(perGuestLine("champagne-toast", champagneToast.label, pourPrice("champagneToast", barPackage)));
  if (addOns.customBeers > 0 && allowed.customBeer) {
    lines.push({
      id: "custom-beer",
      section: "bar",
      label: customBeer.label,
      detail: `${formatMoney(customBeer.perBeer)} × ${addOns.customBeers} beers`,
      amount: customBeer.perBeer * addOns.customBeers,
      taxable: true,
    });
  }
  return lines;
}

/** Whether the holiday fee is charged: the staff toggle when set, else weddings on a holiday weekend. */
export function holidayFeeApplies(event: QuoteEvent, staffAddOns: StaffAddOns | null = null): boolean {
  return staffAddOns?.holidayFee ?? (isWedding(event.eventType) && venueRentalFor(event.eventDate, event.eventType).holiday !== null);
}

export function priceQuote(
  event: QuoteEvent,
  selections: QuoteSelections,
  discount: VenueDiscount | null = null,
  staffAddOns: StaffAddOns | null = null,
  additions: CustomAddition[] = [],
): Quote {
  const guests = event.guestCount;
  const wedding = isWedding(event.eventType);
  const rental = venueRentalFor(event.eventDate, event.eventType);
  const lineItems: LineItem[] = [];
  const notes: string[] = [];

  const rentalDayLabel = rental.holiday
    ? `${dayKindLabels[rental.dayKind]} (${rental.holidayDay ? "holiday" : "holiday weekend"}: Saturday rate)`
    : dayKindLabels[rental.dayKind];
  // "Christmas" on the day itself, "Labor Day weekend" on its Friday–Sunday.
  const holidayName = rental.holiday && (rental.holidayDay ? rental.holiday : `${rental.holiday} weekend`);
  const holidayPriced = rental.holidayDay ? `${holidayName} is priced` : `${holidayName} dates are priced`;
  lineItems.push({
    id: "venue-rental",
    section: "venue",
    label: "Venue rental",
    detail: wedding ? `${rentalDayLabel}, ${seasons[rental.season].label.toLowerCase()}` : `${rentalDayLabel}, 3 hours`,
    amount: rental.amount,
    taxable: false,
  });
  if (holidayFeeApplies(event, staffAddOns)) {
    lineItems.push({
      id: "holiday-fee",
      section: "venue",
      label: "Holiday fee",
      detail: holidayName || undefined,
      amount: HOLIDAY_FEE,
      taxable: false,
    });
    if (rental.holiday) notes.push(`${holidayPriced} at the Saturday rate, plus a ${formatMoney(HOLIDAY_FEE)} holiday fee.`);
  } else if (rental.holiday) {
    notes.push(`${holidayPriced} at the Saturday rate.`);
  }

  if (wedding) {
    for (const addOn of venueAddOns) {
      if (selections[addOn.id]) {
        lineItems.push({ id: addOn.id, section: "venue", label: addOn.label, amount: addOn.price, taxable: false });
      }
    }
  } else {
    const hours = clampExtraHours(selections.extraHours);
    if (hours > 0) {
      lineItems.push({
        id: "extra-hours",
        section: "venue",
        label: "Extra hours",
        detail: `${formatMoney(EXTRA_HOUR_RATE)} × ${hours} ${hours === 1 ? "hour" : "hours"}`,
        amount: EXTRA_HOUR_RATE * hours,
        taxable: false,
      });
    }
  }

  if (staffAddOns?.outsideCatering) {
    lineItems.push({ id: "outside-catering", section: "venue", label: "Outside catering fee", amount: OUTSIDE_CATERING_FEE, taxable: false });
  }

  // The discount covers the venue rental and the wedding venue add-ons only.
  const discountedAddOns = wedding ? venueAddOns.filter((addOn) => selections[addOn.id]) : [];
  const discountable = rental.amount + discountedAddOns.reduce((sum, addOn) => sum + addOn.price, 0);
  const venueDiscount = venueDiscountOn(discountable, discount);
  if (discount && venueDiscount > 0) {
    lineItems.push({
      id: "venue-discount",
      section: "venue",
      label: "Discount",
      detail: discountDetail(discount, ["venue rental", ...discountedAddOns.map((addOn) => addOn.label)]),
      amount: -venueDiscount,
      taxable: false,
    });
  }

  const additionLines = validateAdditions(additions).length === 0 ? additions.map((item, i) => additionLine(item, i, guests)) : [];
  const alcoholAdditions = additionLines.filter((line) => line.section === "bar");

  let barMinimumAdjustment = 0;
  if (!selections.barPackage) lineItems.push(...alcoholAdditions);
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
    // Staff add-ons and alcohol additions count toward the bar minimum.
    const addOnLines = [...(staffAddOns ? staffAddOnLines(event, pkg.id, staffAddOns) : []), ...alcoholAdditions];
    lineItems.push(...addOnLines);
    const barSpend = packageAmount + addOnLines.reduce((sum, item) => sum + item.amount, 0);
    const minimum = barMinimums[event.eventType];
    if (barSpend < minimum) {
      barMinimumAdjustment = minimum - barSpend;
      lineItems.push({
        id: "bar-minimum",
        section: "bar",
        label: "Bar minimum adjustment",
        detail: barMinimumNote(event.eventType),
        amount: barMinimumAdjustment,
        taxable: pkg.alcoholic,
        emphasis: true,
      });
    }
  }

  lineItems.push(...additionLines.filter((line) => line.section === "other"));

  const subtotal = lineItems.reduce((sum, item) => sum + item.amount, 0);
  const alcoholTax = alcoholTaxOn(lineItems.filter((i) => i.taxable).reduce((sum, i) => sum + i.amount, 0));
  return {
    venueRental: rental,
    lineItems,
    notes,
    barMinimumAdjustment,
    venueDiscount,
    subtotal,
    alcoholTax,
    total: subtotal + alcoholTax,
    holidayFeeWaived: staffAddOns?.holidayFee === false,
  };
}
