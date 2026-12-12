import { describe, expect, it } from "vitest";
import {
  ALCOHOL_TAX_PERCENT,
  barMinimums,
  BAR_MINIMUM_EXEMPT,
  barPackages,
  eventTypes,
  EXTRA_HOUR_RATE,
  nonWeddingRentalRates,
  includedAmenities,
  QUOTE_VALID_DAYS,
  seasons,
  venueAddOns,
  venueRentalRates,
} from "./pricing";

/** These pin the venue's published prices. Change them only when the prices change. */
describe("rate card", () => {
  it("covers every month in exactly one season", () => {
    const months = [...seasons.off.months, ...seasons.busy.months].sort((a, b) => a - b);
    expect(months).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(seasons.off.months).toEqual([12, 1, 2, 3]);
  });

  it("matches the published venue rental rates", () => {
    expect(venueRentalRates).toEqual({
      off: { weekday: 5750, friday: 6500, saturday: 7250, sunday: 6000 },
      busy: { weekday: 6000, friday: 7000, saturday: 8250, sunday: 6750 },
    });
  });

  it("matches the published venue add-ons", () => {
    expect(venueAddOns.map((a) => [a.id, a.price])).toEqual([
      ["ceremony", 1500],
      ["earlyAccess", 1000],
    ]);
  });

  it("matches the bar packages, including No bar", () => {
    expect(barPackages.map((p) => [p.id, p.perGuest, p.alcoholic])).toEqual([
      ["non-alcoholic", 15, false],
      ["beer-wine", 29, true],
      ["beer-wine-liquor", 39, true],
      ["no-bar", 0, false],
    ]);
  });

  it("has a $3,500 wedding / $1,500 non-wedding bar minimum that No bar is exempt from", () => {
    expect(barMinimums).toEqual({ Wedding: 3500, "Non-wedding": 1500 });
    expect(BAR_MINIMUM_EXEMPT).toEqual(["no-bar"]);
  });

  it("matches tax and validity", () => {
    expect(ALCOHOL_TAX_PERCENT).toBe(10);
    expect(QUOTE_VALID_DAYS).toBe(7);
  });

  it("lists the two event types", () => {
    expect(eventTypes).toEqual(["Wedding", "Non-wedding"]);
  });

  it("matches the non-wedding rate sheet", () => {
    expect(nonWeddingRentalRates).toEqual({ weekday: 2500, sunday: 2500, friday: 3500, saturday: 3500 });
    expect(EXTRA_HOUR_RATE).toBe(275);
  });

  it("lists what's included", () => {
    expect(includedAmenities.map((g) => g.heading)).toEqual([
      "With the venue",
      "During your ceremony",
      "During your cocktail hour",
      "During your reception",
    ]);
    expect(includedAmenities.every((g) => g.items.length > 0)).toBe(true);
  });
});
