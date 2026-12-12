import { describe, expect, it } from "vitest";
import { quoteDates } from "./quoteMeta";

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
