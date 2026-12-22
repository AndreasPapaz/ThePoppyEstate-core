import { describe, expect, it } from "vitest";
import { rentalIncludesCopy } from "@/content/pricing";
import {
  emptySelections,
  emptyStaffAddOns,
  formatMoney,
  priceQuote,
  validateEvent,
  validateAdditions,
  validateDiscount,
  validateSelections,
  validateStaffAddOns,
  venueRentalFor,
  type CustomAddition,
  type QuoteEvent,
  type QuoteSelections,
  type StaffAddOns,
} from "./pricing";

const wedding = (guestCount: number, eventDate = "2027-06-12"): QuoteEvent => ({ eventType: "Wedding", eventDate, guestCount });
const party = (guestCount: number, eventDate = "2027-06-12"): QuoteEvent => ({ eventType: "Non-wedding", eventDate, guestCount });
const select = (overrides: Partial<QuoteSelections>): QuoteSelections => ({ ...emptySelections, ...overrides });
const line = (quote: ReturnType<typeof priceQuote>, id: string) => quote.lineItems.find((i) => i.id === id);

describe("venue rental", () => {
  it("prices a busy-season Saturday", () => {
    expect(venueRentalFor("2027-06-12", "Wedding").amount).toBe(8250);
  });

  it("prices an off-season weekday", () => {
    expect(venueRentalFor("2028-01-12", "Wedding").amount).toBe(5750);
  });

  it("switches season between March 31 and April 1", () => {
    expect(venueRentalFor("2027-03-31", "Wedding").amount).toBe(5750);
    expect(venueRentalFor("2027-04-01", "Wedding").amount).toBe(6000);
  });

  it("prices each day of the week", () => {
    // Busy season: Thu Jun 10 … Sun Jun 13, 2027.
    expect(["2027-06-10", "2027-06-11", "2027-06-12", "2027-06-13"].map((d) => venueRentalFor(d, "Wedding").amount)).toEqual([6000, 7000, 8250, 6750]);
    // Off season: Thu Feb 3 … Sun Feb 6, 2028 (no holiday nearby).
    expect(["2028-02-03", "2028-02-04", "2028-02-05", "2028-02-06"].map((d) => venueRentalFor(d, "Wedding").amount)).toEqual([5750, 6500, 7250, 6000]);
  });

  it("charges the Saturday rate on a holiday weekend", () => {
    const rental = venueRentalFor("2027-09-05", "Wedding"); // Sunday before Labor Day
    expect(rental.amount).toBe(8250);
    expect(rental.holiday).toBe("Labor Day");
    expect(venueRentalFor("2027-12-24", "Wedding").amount).toBe(7250); // Christmas Eve, off-season Friday
    expect(venueRentalFor("2028-01-14", "Wedding").amount).toBe(7250); // Friday of MLK weekend 2028
  });

  it("charges the Saturday rate on the holiday itself when it's a weekday", () => {
    expect(venueRentalFor("2027-09-06", "Wedding")).toMatchObject({ amount: 8250, holiday: "Labor Day", holidayDay: true }); // Monday
    expect(venueRentalFor("2028-12-25", "Wedding")).toMatchObject({ amount: 7250, holiday: "Christmas", holidayDay: true }); // Monday, off season
    expect(venueRentalFor("2027-09-05", "Wedding").holidayDay).toBe(false); // the weekend before
    expect(venueRentalFor("2028-12-26", "Wedding")).toMatchObject({ amount: 5750, holiday: null, holidayDay: false }); // the day after
  });
});

describe("non-wedding venue rental", () => {
  it("charges $2,500 Sunday–Thursday and $3,500 Friday + Saturday, in every season", () => {
    // Busy season: Sun Jun 6 … Sat Jun 12, 2027.
    const busy = ["2027-06-06", "2027-06-07", "2027-06-10", "2027-06-11", "2027-06-12"];
    expect(busy.map((d) => venueRentalFor(d, "Non-wedding").amount)).toEqual([2500, 2500, 2500, 3500, 3500]);
    // Off season: Thu Feb 3 … Sun Feb 6, 2028.
    const off = ["2028-02-03", "2028-02-04", "2028-02-05", "2028-02-06"];
    expect(off.map((d) => venueRentalFor(d, "Non-wedding").amount)).toEqual([2500, 3500, 3500, 2500]);
  });

  it("charges the Saturday rate on a holiday weekend, with no holiday fee", () => {
    const quote = priceQuote(party(40, "2027-09-05"), select({ barPackage: null }));
    expect(line(quote, "venue-rental")?.amount).toBe(3500);
    expect(line(quote, "holiday-fee")).toBeUndefined();
    expect(quote.notes).toEqual(["Labor Day weekend dates are priced at the Saturday rate."]);
    expect(quote.total).toBe(3500);
    const thanksgiving = priceQuote(party(40, "2027-11-25"), select({ barPackage: null }));
    expect(line(thanksgiving, "venue-rental")?.amount).toBe(3500);
    expect(line(thanksgiving, "holiday-fee")).toBeUndefined();
    expect(thanksgiving.notes).toEqual(["Thanksgiving is priced at the Saturday rate."]);
  });

  it("adds extra hours at $275/hr, untaxed", () => {
    const quote = priceQuote(party(40), select({ extraHours: 2, barPackage: null }));
    expect(line(quote, "extra-hours")).toMatchObject({ label: "Extra hours", detail: "$275 × 2 hours", amount: 550, taxable: false });
    expect(quote.total).toBe(3500 + 550);
  });

  it("ignores out-of-range extra hours, and extra hours on weddings", () => {
    expect(line(priceQuote(party(40), select({ extraHours: 99 })), "extra-hours")).toBeUndefined();
    expect(line(priceQuote(party(40), select({ extraHours: -1 })), "extra-hours")).toBeUndefined();
    expect(line(priceQuote(wedding(40), select({ extraHours: 2 })), "extra-hours")).toBeUndefined();
  });

  it("ignores the wedding-only add-ons", () => {
    const quote = priceQuote(party(40), select({ ceremony: true, earlyAccess: true }));
    expect(quote.lineItems.map((i) => i.id)).toEqual(["venue-rental"]);
  });

  it("prices the sample quote: Friday in April, 250 guests, BYOB", () => {
    const quote = priceQuote(party(250, "2027-04-16"), select({ barPackage: "non-alcoholic" }));
    expect(quote.lineItems.map((i) => [i.label, i.amount])).toEqual([
      ["Venue rental", 3500],
      ["Non-alcoholic / BYOB", 3750],
    ]);
    expect(quote.subtotal).toBe(7250);
  });
});

describe("validation", () => {
  it("requires a bar package", () => {
    expect(validateSelections(emptySelections)).toEqual(["Choose a bar package."]);
    expect(validateSelections(select({ barPackage: "non-alcoholic" }))).toEqual([]);
  });

  it("checks the event details", () => {
    const today = "2026-12-11";
    expect(validateEvent({ eventType: "Wedding", eventDate: "2029-12-11", guestCount: 150 }, today)).toEqual([]);
    expect(validateEvent({ eventType: "Wedding", eventDate: today, guestCount: 1 }, today)).toEqual([]);
    expect(validateEvent({ eventType: "Non-wedding", eventDate: "2029-12-11", guestCount: 150 }, today)).toEqual([]);
    expect(validateEvent({ eventType: "Shower", eventDate: "2029-12-11", guestCount: 150 }, today)).toEqual(["Choose an event type."]);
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

  it("applies a $1,500 minimum to non-wedding events", () => {
    const quote = priceQuote(party(40), select({ barPackage: "beer-wine" }));
    expect(line(quote, "bar-minimum")).toMatchObject({ amount: 1500 - 1160, detail: "Added to meet the $1,500 bar minimum" });
    expect(line(priceQuote(party(100), select({ barPackage: "non-alcoholic" })), "bar-minimum")).toBeUndefined(); // $1,500 exactly
  });

  it("adds no adjustment once the package reaches the minimum", () => {
    expect(line(priceQuote(wedding(150), select({ barPackage: "beer-wine-liquor" })), "bar-minimum")).toBeUndefined();
    // $39 × 90 = $3,510.
    expect(line(priceQuote(wedding(90), select({ barPackage: "beer-wine-liquor" })), "bar-minimum")).toBeUndefined();
  });

  it("adds a $2,500 untaxed holiday fee on a holiday weekend, on top of the Saturday rate", () => {
    const quote = priceQuote({ eventType: "Wedding", eventDate: "2027-09-05", guestCount: 150 }, select({ barPackage: null }));
    expect(line(quote, "venue-rental")?.amount).toBe(8250);
    expect(line(quote, "holiday-fee")).toMatchObject({ section: "venue", label: "Holiday fee", amount: 2500, taxable: false });
    expect(quote.subtotal).toBe(10750);
    expect(quote.alcoholTax).toBe(0);
  });

  it("adds no holiday fee off a holiday weekend or holiday", () => {
    expect(line(priceQuote(wedding(150), select({ barPackage: null })), "holiday-fee")).toBeUndefined();
    expect(line(priceQuote({ eventType: "Wedding", eventDate: "2028-12-26", guestCount: 150 }, select({ barPackage: null })), "holiday-fee")).toBeUndefined();
  });

  it("adds the holiday fee when the holiday itself falls on a weekday", () => {
    const christmas = priceQuote({ eventType: "Wedding", eventDate: "2028-12-25", guestCount: 120 }, select({ barPackage: null }));
    expect(line(christmas, "venue-rental")).toMatchObject({ amount: 7250, detail: "Weekday (holiday: Saturday rate), off season" });
    expect(line(christmas, "holiday-fee")).toMatchObject({ label: "Holiday fee", detail: "Christmas", amount: 2500, taxable: false });
    expect(christmas.notes).toContain("Christmas is priced at the Saturday rate, plus a $2,500 holiday fee.");
    expect(christmas.total).toBe(9750);
    const thanksgiving = priceQuote({ eventType: "Wedding", eventDate: "2027-11-25", guestCount: 150 }, select({ barPackage: null }));
    expect(thanksgiving.total).toBe(8250 + 2500);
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

describe("staff discount", () => {
  const order = select({ ceremony: true, barPackage: "beer-wine-liquor" });

  it("takes a percentage off the venue rental and Ceremony + Rehearsal, not the bar", () => {
    const quote = priceQuote(wedding(150), order, { kind: "percent", value: 10 });
    // 10% of $8,250 + $1,500.
    expect(line(quote, "venue-discount")).toMatchObject({ label: "Discount", detail: "10% off venue rental and Ceremony + Rehearsal", amount: -975 });
    expect(quote.venueDiscount).toBe(975);
    expect(line(quote, "ceremony")?.amount).toBe(1500);
    expect(quote.alcoholTax).toBe(585);
    expect(quote.total).toBe(16185 - 975);
  });

  it("covers Early Access too, and lists it", () => {
    const quote = priceQuote(wedding(150), select({ ceremony: true, earlyAccess: true }), { kind: "percent", value: 10 });
    expect(line(quote, "venue-discount")).toMatchObject({ detail: "10% off venue rental, Ceremony + Rehearsal and Early Access", amount: -1075 });
  });

  it("leaves out the holiday fee and non-wedding extra hours", () => {
    // Labor Day weekend 2027: Saturday rate plus the holiday fee.
    const holiday = priceQuote(wedding(150, "2027-05-29"), select({}), { kind: "percent", value: 10 });
    expect(line(holiday, "venue-discount")?.amount).toBe(-Math.round(holiday.venueRental.amount / 10));
    const extra = priceQuote(party(80), select({ extraHours: 2 }), { kind: "percent", value: 10 });
    expect(line(extra, "venue-discount")).toMatchObject({ detail: "10% off venue rental", amount: -350 });
  });

  it("takes a dollar amount off, rounded to whole dollars", () => {
    const quote = priceQuote(wedding(150), order, { kind: "amount", value: 500.4 });
    expect(line(quote, "venue-discount")).toMatchObject({ detail: "$500 off venue rental and Ceremony + Rehearsal", amount: -500 });
    expect(quote.total).toBe(16185 - 500);
  });

  it("never discounts more than the rental and venue add-ons", () => {
    expect(priceQuote(wedding(150), order, { kind: "amount", value: 20000 }).venueDiscount).toBe(9750);
    expect(priceQuote(wedding(150), order, { kind: "percent", value: 100 }).venueDiscount).toBe(9750);
  });

  it("adds no line for no discount, a zero discount, or an invalid one", () => {
    for (const discount of [null, { kind: "amount", value: 0 }, { kind: "percent", value: 150 }, { kind: "amount", value: -5 }] as const) {
      const quote = priceQuote(wedding(150), order, discount);
      expect(line(quote, "venue-discount")).toBeUndefined();
      expect(quote.total).toBe(16185);
    }
  });

  it("validates the discount", () => {
    expect(validateDiscount({ kind: "percent", value: 101 })).toEqual(["A percentage discount can't be more than 100%."]);
    expect(validateDiscount({ kind: "amount", value: Number.NaN })).toEqual(["Enter a discount of 0 or more."]);
    expect(validateDiscount({ kind: "amount", value: 9999 })).toEqual([]);
  });
});

describe("staff bar add-ons", () => {
  const addOns = (overrides: Partial<StaffAddOns>): StaffAddOns => ({ ...emptyStaffAddOns, ...overrides });
  const all = addOns({ specialtyCocktail: true, customCocktail: true, premiumLiquors: 2, dinnerWine: true, champagneToast: true, customBeers: 48 });

  it("prices every add-on with the full bar, taxed as alcohol", () => {
    const quote = priceQuote(wedding(150), select({ barPackage: "beer-wine-liquor" }), null, all);
    expect(quote.lineItems.filter((i) => i.section === "bar").map((i) => [i.id, i.detail, i.amount])).toEqual([
      ["beer-wine-liquor", "$39 × 150 guests", 5850],
      ["specialty-cocktail", "$5 × 150 guests", 750],
      ["custom-cocktail", "$15 × 150 guests", 2250],
      ["premium-liquor", "$5 × 150 guests × 2 liquors", 1500],
      ["dinner-wine", "$14 × 150 guests", 2100],
      ["champagne-toast", "$16 × 150 guests", 2400],
      ["custom-beer", "$15 × 48 beers", 720],
    ]);
    const bar = 5850 + 750 + 2250 + 1500 + 2100 + 2400 + 720;
    expect(quote.subtotal).toBe(8250 + bar);
    expect(quote.alcoholTax).toBe(bar / 10);
  });

  it("offers cocktails and premium liquor with Beer, Wine + Liquor only", () => {
    const quote = priceQuote(wedding(150), select({ barPackage: "beer-wine" }), null, all);
    for (const id of ["specialty-cocktail", "custom-cocktail", "premium-liquor"]) expect(line(quote, id)).toBeUndefined();
    expect(line(quote, "dinner-wine")?.amount).toBe(14 * 150);
  });

  it("charges the higher wine and champagne prices with Non-alcoholic / BYOB", () => {
    const quote = priceQuote(wedding(150), select({ barPackage: "non-alcoholic" }), null, addOns({ dinnerWine: true, champagneToast: true }));
    expect(line(quote, "dinner-wine")).toMatchObject({ detail: "$16 × 150 guests", amount: 2400, taxable: true });
    expect(line(quote, "champagne-toast")).toMatchObject({ detail: "$18 × 150 guests", amount: 2700 });
  });

  it("counts add-ons toward the bar minimum", () => {
    // BYOB $15 × 100 = $1,500, plus a $16 × 100 dinner wine = $3,100: $400 short of $3,500.
    const quote = priceQuote(wedding(100), select({ barPackage: "non-alcoholic" }), null, addOns({ dinnerWine: true }));
    expect(quote.barMinimumAdjustment).toBe(400);
    expect(quote.lineItems.at(-1)?.id).toBe("bar-minimum");
    // Enough add-ons clear the minimum entirely.
    expect(priceQuote(wedding(100), select({ barPackage: "non-alcoholic" }), null, addOns({ dinnerWine: true, champagneToast: true })).barMinimumAdjustment).toBe(0);
  });

  it("offers your own beer for weddings only", () => {
    expect(line(priceQuote(party(100), select({ barPackage: "beer-wine" }), null, addOns({ customBeers: 24 })), "custom-beer")).toBeUndefined();
    expect(line(priceQuote(wedding(100), select({ barPackage: "beer-wine" }), null, addOns({ customBeers: 24 })), "custom-beer")?.amount).toBe(360);
  });

  it("adds nothing before a bar package is chosen, or to a visitor's quote", () => {
    expect(priceQuote(wedding(150), select({}), null, all).lineItems.some((i) => i.section === "bar")).toBe(false);
    expect(priceQuote(wedding(150), select({ barPackage: "beer-wine-liquor" })).lineItems.filter((i) => i.section === "bar")).toHaveLength(1);
  });

  it("validates counts", () => {
    expect(validateStaffAddOns(addOns({ customBeers: 12 }))).toEqual(["Your own beer has a 24-beer minimum."]);
    expect(validateStaffAddOns(addOns({ premiumLiquors: 11 }))).toEqual(["Enter between 0 and 10 premium liquors."]);
    expect(validateStaffAddOns(addOns({ customBeers: 24, premiumLiquors: 3 }))).toEqual([]);
  });
});

describe("staff additions", () => {
  const item = (overrides: Partial<CustomAddition>): CustomAddition => ({ category: "misc", description: "Extra item", price: 100, basis: "flat", ...overrides });
  const order = select({ barPackage: "beer-wine-liquor" });

  it("prices per-guest and flat items, rounding each line to whole dollars", () => {
    const quote = priceQuote(wedding(150), order, null, null, [
      item({ description: "Late-night snacks", price: 7.5, basis: "perGuest" }),
      item({ description: "Photo booth", price: 850 }),
    ]);
    expect(quote.lineItems.filter((i) => i.section === "other").map((i) => [i.label, i.detail, i.amount, i.taxable])).toEqual([
      ["Late-night snacks", "$7.50 × 150 guests", 1125, false],
      ["Photo booth", undefined, 850, false],
    ]);
    expect(quote.subtotal).toBe(8250 + 5850 + 1125 + 850);
    // Misc. isn't taxed.
    expect(quote.alcoholTax).toBe(585);
  });

  it("taxes alcohol additions and counts them toward the bar minimum", () => {
    // BYOB $15 × 100 = $1,500 plus a $1,200 keg: $800 short of $3,500.
    const quote = priceQuote(wedding(100), select({ barPackage: "non-alcoholic" }), null, null, [item({ category: "alcohol", description: "Keg", price: 1200 })]);
    expect(line(quote, "addition-1")).toMatchObject({ section: "bar", label: "Keg", amount: 1200, taxable: true });
    expect(quote.barMinimumAdjustment).toBe(800);
    expect(quote.alcoholTax).toBe(120);
  });

  it("validates each item", () => {
    expect(validateAdditions([item({ description: " " }), item({ price: -1 }), item({ price: Number.NaN })])).toEqual([
      "Item 1: add a description.",
      "Item 2: enter a price of 0 or more.",
      "Item 3: enter a price of 0 or more.",
    ]);
    expect(validateAdditions([item({})])).toEqual([]);
  });
});

describe("staff holiday fee toggle", () => {
  const laborDayWeekend = { eventType: "Wedding", eventDate: "2027-09-05", guestCount: 150 } as const;
  const fee = (holidayFee: boolean | null) => ({ ...emptyStaffAddOns, holidayFee });

  it("follows the date when staff leave it alone", () => {
    expect(emptyStaffAddOns.holidayFee).toBeNull();
    expect(line(priceQuote(laborDayWeekend, select({}), null, fee(null)), "holiday-fee")?.amount).toBe(2500);
    expect(line(priceQuote(wedding(150), select({}), null, fee(null)), "holiday-fee")).toBeUndefined();
  });

  it("waives the fee on a holiday weekend, keeping the Saturday rate", () => {
    const quote = priceQuote(laborDayWeekend, select({ barPackage: null }), null, fee(false));
    expect(line(quote, "holiday-fee")).toBeUndefined();
    expect(line(quote, "venue-rental")?.amount).toBe(8250);
    expect(quote.subtotal).toBe(8250);
    expect(quote.notes).toContain("Labor Day weekend dates are priced at the Saturday rate.");
  });

  it("drops every mention of the fee when staff waive it", () => {
    const waived = priceQuote(laborDayWeekend, select({}), null, fee(false));
    expect(waived.holidayFeeWaived).toBe(true);
    expect(JSON.stringify(waived)).not.toMatch(/holiday fee/i);
    for (const pdf of [false, true]) {
      for (const eventType of ["Wedding", "Non-wedding"] as const) {
        const text = rentalIncludesCopy(eventType, { pdf, holidayFee: false });
        expect(text).not.toMatch(/holiday|Saturday venue rental rates/i);
        expect(text).toMatch(/\)\.$|Event Manager\.$|cleanup\.$/);
      }
      expect(rentalIncludesCopy("Wedding", { pdf, holidayFee: true })).toMatch(/plus a \$2,500 holiday fee\.$/);
    }
    expect(priceQuote(laborDayWeekend, select({})).holidayFeeWaived).toBe(false);
    expect(priceQuote(laborDayWeekend, select({}), null, fee(true)).holidayFeeWaived).toBe(false);
  });

  it("adds the fee to any other date or event, untaxed and never discounted", () => {
    for (const event of [wedding(150), party(80)]) {
      const plain = priceQuote(event, select({}), { kind: "percent", value: 50 });
      const quote = priceQuote(event, select({}), { kind: "percent", value: 50 }, fee(true));
      expect(line(quote, "holiday-fee")).toMatchObject({ section: "venue", label: "Holiday fee", amount: 2500, taxable: false });
      expect(quote.venueDiscount).toBe(plain.venueDiscount);
      expect(quote.total).toBe(plain.total + 2500);
    }
  });
});

describe("outside catering fee", () => {
  const catering = { ...emptyStaffAddOns, outsideCatering: true };

  it("adds a flat $1,000 venue fee for any event, untaxed and never discounted", () => {
    for (const event of [wedding(150), party(80)]) {
      const plain = priceQuote(event, select({}), { kind: "percent", value: 50 });
      const quote = priceQuote(event, select({}), { kind: "percent", value: 50 }, catering);
      expect(line(quote, "outside-catering")).toMatchObject({ section: "venue", label: "Outside catering fee", amount: 1000, taxable: false });
      expect(quote.venueDiscount).toBe(plain.venueDiscount);
      expect(quote.total).toBe(plain.total + 1000);
    }
  });

  it("isn't on a visitor's quote", () => {
    expect(line(priceQuote(wedding(150), select({})), "outside-catering")).toBeUndefined();
  });
});
