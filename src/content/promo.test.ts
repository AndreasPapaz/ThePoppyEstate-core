import { describe, expect, it } from "vitest";
import { isTourPromoActive } from "./promo";

describe("isTourPromoActive", () => {
  it("runs through Jan 1, 2027 in the venue's time zone", () => {
    expect(isTourPromoActive(new Date("2026-12-14T12:00:00Z"))).toBe(true);
    expect(isTourPromoActive(new Date("2027-01-01T20:00:00Z"))).toBe(true);
    expect(isTourPromoActive(new Date("2027-01-03T12:00:00Z"))).toBe(false);
  });
});
