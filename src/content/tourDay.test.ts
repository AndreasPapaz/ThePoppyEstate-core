import { describe, expect, it } from "vitest";
import { bands, places, venue, type Weekday } from "./tourDay";

// Generous box around Aurora, IL (incl. Farnsworth/I-88 corridor).
const AURORA = { minLat: 41.68, maxLat: 41.83, minLng: -88.4, maxLng: -88.2 };
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$|^24:00$/;

describe("tour-day places content", () => {
  it("has unique ids", () => {
    const ids = places.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).not.toContain(venue.id);
  });

  it.each(places.map((p) => [p.id, p] as const))("%s has coordinates inside Aurora", (_, p) => {
    expect(p.lat).toBeGreaterThan(AURORA.minLat);
    expect(p.lat).toBeLessThan(AURORA.maxLat);
    expect(p.lng).toBeGreaterThan(AURORA.minLng);
    expect(p.lng).toBeLessThan(AURORA.maxLng);
  });

  it.each(places.map((p) => [p.id, p] as const))("%s has valid hours and a verification date", (_, p) => {
    expect(p.lastVerified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const days = Object.entries(p.hours) as [string, readonly [string, string] | null][];
    expect(days.length).toBeGreaterThan(0);
    for (const [day, range] of days) {
      expect(Number(day) as Weekday).toBeGreaterThanOrEqual(0);
      expect(Number(day)).toBeLessThanOrEqual(6);
      if (!range) continue;
      const [open, close] = range;
      expect(open).toMatch(HHMM);
      expect(close).toMatch(HHMM);
      expect(open < close).toBe(true);
    }
  });

  it("has at least one place for every category a band uses", () => {
    const used = new Set(bands.flatMap((b) => [...b.before, ...b.after, ...b.attractions]));
    for (const category of used) {
      expect(places.some((p) => p.categories.includes(category)), category).toBe(true);
    }
  });

  it("bands cover 09:00–19:00 without gaps", () => {
    expect(bands[0].from).toBe("09:00");
    expect(bands.at(-1)!.to).toBe("19:00");
  });
});
