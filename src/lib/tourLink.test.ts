import { describe, expect, it } from "vitest";
import { tourBookingUrl } from "./tourLink";

describe("tourBookingUrl", () => {
  it("opens Calendly on the current month", () => {
    expect(tourBookingUrl("2026-12-12")).toBe("https://calendly.com/thepoppyestate/30min?back=1&month=2026-12");
    expect(tourBookingUrl("2027-01-01")).toBe("https://calendly.com/thepoppyestate/30min?back=1&month=2027-01");
  });
});
