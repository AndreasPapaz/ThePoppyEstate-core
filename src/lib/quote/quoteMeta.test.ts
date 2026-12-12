import { describe, expect, it } from "vitest";
import { generateQuoteNumber, QUOTE_NUMBER_PATTERN, quoteDates } from "./quoteMeta";

describe("quote number", () => {
  it("encodes the event date and a random suffix", () => {
    expect(generateQuoteNumber("2027-06-12", () => new Uint8Array([4, 15, 3, 10]))).toBe("PE-270612-4F3A");
  });

  it("always matches the quote number format", () => {
    for (let i = 0; i < 200; i++) {
      expect(generateQuoteNumber("2027-06-12")).toMatch(QUOTE_NUMBER_PATTERN);
    }
  });
});

describe("quote dates", () => {
  it("is valid for 7 days from the day it's issued", () => {
    expect(quoteDates(new Date("2026-12-11T18:00:00Z"))).toEqual({ issuedOn: "2026-12-11", validThrough: "2026-12-18" });
  });

  it("uses the venue's date, not UTC", () => {
    // 2 AM UTC on Dec 12 is still Dec 11 in Aurora.
    expect(quoteDates(new Date("2026-12-12T02:00:00Z")).issuedOn).toBe("2026-12-11");
  });

  it("rolls over month and year ends", () => {
    expect(quoteDates(new Date("2026-12-28T18:00:00Z")).validThrough).toBe("2027-01-04");
  });
});
