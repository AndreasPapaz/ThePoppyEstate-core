import { describe, expect, it } from "vitest";
import {
  emptySelections,
  formatMoney,
  priceQuote,
  validateEvent,
  validateSelections,
  venueRentalFor,
  type QuoteEvent,
  type QuoteSelections,
} from "./pricing";

const wedding = (guestCount: number, eventDate = "2027-06-12"): QuoteEvent => ({ eventType: "Wedding", eventDate, guestCount });
const select = (overrides: Partial<QuoteSelections>): QuoteSelections => ({ ...emptySelections, ...overrides });
const line = (quote: ReturnType<typeof priceQuote>, id: string) => quote.lineItems.find((i) => i.id === id);

describe("venue rental", () => {
  it("prices a busy-season Saturday", () => {
    expect(venueRentalFor("2027-06-12").amount).toBe(8250);
  });

  it("prices an off-season weekday", () => {
    expect(venueRentalFor("2028-01-12").amount).toBe(5750);
  });

  it("switches season between March 31 and April 1", () => {
    expect(venueRentalFor("2027-03-31").amount).toBe(5750);
    expect(venueRentalFor("2027-04-01").amount).toBe(6000);
  });

  it("prices each day of the week", () => {
    // Busy season: Thu Jun 10 … Sun Jun 13, 2027.
    expect(["2027-06-10", "2027-06-11", "2027-06-12", "2027-06-13"].map((d) => venueRentalFor(d).amount)).toEqual([6000, 7000, 8250, 6750]);
    // Off season: Thu Feb 3 … Sun Feb 6, 2028 (no holiday nearby).
    expect(["2028-02-03", "2028-02-04", "2028-02-05", "2028-02-06"].map((d) => venueRentalFor(d).amount)).toEqual([5750, 6500, 7250, 6000]);
  });

  it("charges the Saturday rate on a holiday weekend", () => {
    const rental = venueRentalFor("2027-05-30"); // Sunday before Memorial Day
    expect(rental.amount).toBe(8250);
    expect(rental.holiday).toBe("Memorial Day");
    expect(venueRentalFor("2027-12-24").amount).toBe(7250); // Christmas Eve, off-season Friday
    expect(venueRentalFor("2028-01-14").amount).toBe(7250); // Friday of MLK weekend 2028
  });

  it("charges the weekday rate on the holiday itself when it's a weekday", () => {
    expect(venueRentalFor("2027-05-31").amount).toBe(6000);
  });
});

describe("validation", () => {
  it("requires a bar package (No bar counts)", () => {
    expect(validateSelections(emptySelections)).toEqual(["Choose a bar package."]);
    expect(validateSelections(select({ barPackage: "no-bar" }))).toEqual([]);
  });

  it("checks the event details", () => {
    const today = "2026-12-11";
    expect(validateEvent({ eventType: "Wedding", eventDate: "2029-12-11", guestCount: 150 }, today)).toEqual([]);
    expect(validateEvent({ eventType: "Wedding", eventDate: today, guestCount: 1 }, today)).toEqual([]);
    expect(validateEvent({ eventType: "Gala", eventDate: "2029-12-11", guestCount: 150 }, today)).toEqual(["Choose an event type."]);
    expect(validateEvent({ eventType: "Wedding", eventDate: "2026-12-10", guestCount: 150 }, today)).toEqual(["Event date can't be in the past."]);
    expect(validateEvent({ eventType: "Wedding", eventDate: "2027-02-30", guestCount: 150 }, today)).toEqual(["Enter a valid event date."]);
    expect(validateEvent({ eventType: "Wedding", eventDate: "2029-12-11", guestCount: 0 }, today)).toHaveLength(1);
    expect(validateEvent({ eventType: "Wedding", eventDate: "2029-12-11", guestCount: 1001 }, today)).toHaveLength(1);
    expect(validateEvent({ eventType: "Wedding", eventDate: "2029-12-11", guestCount: 2.5 }, today)).toHaveLength(1);
  });
});

describe("priceQuote", () => {
  it("prices the worked example", () => {
    const quote = priceQuote(wedding(150), select({ ceremony: true, barPackage: "beer-wine-liquor" }));
    expect(quote.lineItems.map((i) => [i.label, i.amount])).toEqual([
      ["Venue rental", 8250],
      ["Ceremony + Rehearsal", 1500],
      ["Beer, Wine + Liquor", 5850],
    ]);
    expect(quote.subtotal).toBe(15600);
    expect(quote.alcoholTax).toBe(585);
    expect(quote.total).toBe(16185);
  });

  it("adds Ceremony + Rehearsal and Early Access as separate lines", () => {
    const quote = priceQuote(wedding(150), select({ ceremony: true, earlyAccess: true }));
    expect(line(quote, "ceremony")?.amount).toBe(1500);
    expect(line(quote, "earlyAccess")?.amount).toBe(1000);
    expect(quote.subtotal).toBe(8250 + 1500 + 1000);
  });

  it("tops Non-alcoholic / BYOB up to the $3,500 minimum, in bold, untaxed", () => {
    const quote = priceQuote(wedding(150), select({ barPackage: "non-alcoholic" }));
    expect(line(quote, "non-alcoholic")?.amount).toBe(2250);
    expect(line(quote, "bar-minimum")).toMatchObject({
      amount: 1250,
      emphasis: true,
      detail: "Added to meet the $3,500 bar minimum",
      taxable: false,
    });
    expect(quote.barMinimumAdjustment).toBe(1250);
    expect(quote.alcoholTax).toBe(0);
  });

  it("taxes the adjustment on an alcohol package", () => {
    const quote = priceQuote(wedding(80), select({ barPackage: "beer-wine" }));
    expect(line(quote, "beer-wine")?.amount).toBe(2320);
    expect(line(quote, "bar-minimum")?.amount).toBe(1180);
    expect(quote.alcoholTax).toBe(350); // 10% of $3,500
  });

  it("applies the minimum to every event type", () => {
    for (const eventType of ["Shower", "Corporate", "Celebration", "Other"] as const) {
      const quote = priceQuote({ eventType, eventDate: "2027-06-12", guestCount: 40 }, select({ barPackage: "beer-wine" }));
      expect(line(quote, "bar-minimum")?.amount, eventType).toBe(3500 - 1160);
    }
  });

  it("adds no adjustment once the package reaches the minimum", () => {
    expect(line(priceQuote(wedding(150), select({ barPackage: "beer-wine-liquor" })), "bar-minimum")).toBeUndefined();
    // $39 × 90 = $3,510.
    expect(line(priceQuote(wedding(90), select({ barPackage: "beer-wine-liquor" })), "bar-minimum")).toBeUndefined();
  });

  it("charges nothing for No bar, with no minimum", () => {
    const quote = priceQuote(wedding(150), select({ barPackage: "no-bar" }));
    expect(line(quote, "no-bar")).toMatchObject({ label: "No bar", amount: 0 });
    expect(line(quote, "bar-minimum")).toBeUndefined();
    expect(quote.alcoholTax).toBe(0);
    expect(quote.total).toBe(8250);
  });

  it("adds a $2,500 untaxed holiday fee on a holiday weekend, on top of the Saturday rate", () => {
    const quote = priceQuote({ eventType: "Wedding", eventDate: "2027-05-30", guestCount: 150 }, select({ barPackage: "no-bar" }));
    expect(line(quote, "venue-rental")?.amount).toBe(8250);
    expect(line(quote, "holiday-fee")).toMatchObject({ section: "venue", label: "Holiday fee", amount: 2500, taxable: false });
    expect(quote.subtotal).toBe(10750);
    expect(quote.alcoholTax).toBe(0);
  });

  it("adds no holiday fee off a holiday weekend, or on a weekday holiday itself", () => {
    expect(line(priceQuote(wedding(150), select({ barPackage: "no-bar" })), "holiday-fee")).toBeUndefined();
    const memorialDay = priceQuote({ eventType: "Wedding", eventDate: "2027-05-31", guestCount: 150 }, select({ barPackage: "no-bar" }));
    expect(line(memorialDay, "holiday-fee")).toBeUndefined();
  });

  it("never taxes venue charges", () => {
    expect(priceQuote(wedding(150), select({ ceremony: true, earlyAccess: true })).alcoholTax).toBe(0);
  });

  it("rounds tax half up to whole dollars", () => {
    // Beer + Wine for 125 guests: $3,625 → $362.50 → $363.
    expect(priceQuote(wedding(125), select({ barPackage: "beer-wine" })).alcoholTax).toBe(363);
  });

  it("formats whole dollars", () => {
    expect(formatMoney(16185)).toBe("$16,185");
  });
});
