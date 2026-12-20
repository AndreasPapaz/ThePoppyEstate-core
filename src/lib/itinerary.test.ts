import { describe, expect, it } from "vitest";
import { venue, type Place } from "@/content/tourDay";
import {
  availableAttractions,
  buildTourDayUrl,
  buildItinerary,
  formatTime,
  getBand,
  inSeason,
  isOpen,
  isOpenForSlot,
  OFFSETS,
  partOfDay,
  parseTourParams,
  pickPlace,
  toMinutes,
} from "./itinerary";

const at = (time: string, date?: string) => parseTourParams({ time, date });

describe("parseTourParams", () => {
  it("accepts a valid time, date and names", () => {
    const p = parseTourParams({ time: "14:00", date: "2027-03-14", names: "Sam & Alex" });
    expect(p).toMatchObject({ time: "14:00", isExample: false, names: "Sam & Alex" });
    expect(p.date).toEqual({ iso: "2027-03-14", weekday: 0, label: "Sunday, March 14, 2027" });
  });

  it.each(["09:00", "19:00", "9:00"])("accepts boundary/short time %s", (t) => {
    const p = parseTourParams({ time: t });
    expect(p.isExample).toBe(false);
    expect(p.time).toBe(t === "9:00" ? "09:00" : t);
  });

  it.each(["19:01", "03:00", "08:59", "nonsense", "11:60", "", "25:00"])(
    "falls back to the 11:00 example for %j",
    (t) => {
      const p = parseTourParams({ time: t });
      expect(p).toMatchObject({ time: "11:00", minutes: 660, isExample: true });
    },
  );

  it("falls back when time is missing", () => {
    expect(parseTourParams({}).isExample).toBe(true);
  });

  it("uses the first value when a param repeats", () => {
    expect(parseTourParams({ time: ["15:00", "10:00"] }).time).toBe("15:00");
  });

  it.each(["2027-02-30", "2027-13-01", "tomorrow", "2027-3-1"])("ignores invalid date %s", (d) => {
    expect(parseTourParams({ time: "11:00", date: d }).date).toBeNull();
  });

  it("trims names and caps them at 60 characters", () => {
    expect(parseTourParams({ names: "   " }).names).toBeNull();
    expect(parseTourParams({ names: `  ${"x".repeat(80)}  ` }).names).toHaveLength(60);
  });

  it("keeps markup as plain text (escaping is React's job)", () => {
    expect(parseTourParams({ names: "<script>alert(1)</script>" }).names).toBe("<script>alert(1)</script>");
  });
});

describe("time helpers", () => {
  it("formats 12-hour times", () => {
    expect(formatTime(toMinutes("00:15"))).toBe("12:15 AM");
    expect(formatTime(toMinutes("09:05"))).toBe("9:05 AM");
    expect(formatTime(toMinutes("12:00"))).toBe("12:00 PM");
    expect(formatTime(toMinutes("21:30"))).toBe("9:30 PM");
  });

  it("uses the agreed offsets", () => {
    expect(OFFSETS).toMatchObject({ before: -30, tourStart: 0, tourEnd: 60, after: 75, attraction: 150 });
  });

  it("an 11:00 tour yields 10:30 / 11:00 / 12:15 / 1:30", () => {
    const { stops } = buildItinerary(at("11:00"));
    expect(stops.map((s) => s.time)).toEqual(["10:30 AM", "11:00 AM", "12:15 PM", "1:30 PM"]);
    expect(stops.map((s) => s.key)).toEqual(["before", "tour", "after", "attraction"]);
  });
});

describe("time-of-day bands", () => {
  it.each([
    ["10:00", "morning", ["coffee"], ["lunch", "brewery"]],
    ["14:00", "afternoon", ["coffee", "bakery"], ["brewery"]],
    ["17:30", "evening", ["drinks"], ["dinner"]],
  ])("%s is %s", (time, id, before, after) => {
    const band = getBand(toMinutes(time));
    expect(band.id).toBe(id);
    expect(band.before).toEqual(before);
    expect(band.after).toEqual(after);
  });

  it("covers every minute from 09:00 to 19:00", () => {
    for (let m = toMinutes("09:00"); m <= toMinutes("19:00"); m++) expect(() => getBand(m)).not.toThrow();
  });

  it("picks stop types from the band", () => {
    const labels = (t: string) => buildItinerary(at(t)).stops.map((s) => s.label);
    expect(labels("10:00")[0]).toBe("Coffee");
    expect(["Lunch", "Beer"]).toContain(labels("10:00")[2]);
    expect(["Coffee", "Sweet treat"]).toContain(labels("14:00")[0]);
    expect(labels("14:00")[2]).toBe("Beer");
    expect(labels("17:30")[0]).toBe("Pre-tour drink");
    expect(labels("17:30")[2]).toBe("Dinner");
  });
});

const fixture = (id: string, hours: Place["hours"], categories: Place["categories"] = ["brewery"]): Place => ({
  id,
  name: id,
  categories,
  description: "",
  address: `${id} address`,
  lat: 41.75,
  lng: -88.32,
  distanceFromVenue: "1 min walk",
  hours,
  lastVerified: "2026-12-09",
  source: "test",
});

const noon = { start: toMinutes("12:00"), end: toMinutes("13:00") };

describe("opening hours", () => {
  const closedMonday = fixture("closed-monday", {
    0: ["11:00", "22:00"], 2: ["11:00", "22:00"], 3: ["11:00", "22:00"], 4: ["11:00", "22:00"], 5: ["11:00", "22:00"], 6: ["11:00", "22:00"],
  });
  const openMonday = fixture("open-monday", { 1: ["11:00", "22:00"] });

  it("needs the whole window inside the hours", () => {
    expect(isOpen(closedMonday, noon, 2)).toBe(true);
    expect(isOpen(closedMonday, { start: toMinutes("10:30"), end: toMinutes("11:30") }, 2)).toBe(false);
    expect(isOpen(closedMonday, { start: toMinutes("21:30"), end: toMinutes("22:30") }, 2)).toBe(false);
  });

  it("skips a place closed on that weekday", () => {
    expect(pickPlace(["brewery"], noon, 1, [closedMonday, openMonday])?.place.id).toBe("open-monday");
    expect(pickPlace(["brewery"], noon, 2, [closedMonday, openMonday])?.place.id).toBe("closed-monday");
  });

  it("returns null when nothing is open", () => {
    expect(pickPlace(["brewery"], { start: toMinutes("23:00"), end: toMinutes("23:30") }, 2, [closedMonday])).toBeNull();
  });

  it("without a date, requires the window on at least 4 of 7 days", () => {
    expect(isOpen(closedMonday, noon, null)).toBe(true); // 6 days
    expect(isOpen(openMonday, noon, null)).toBe(false); // 1 day
    const fourDays = fixture("four", { 1: ["11:00", "22:00"], 2: ["11:00", "22:00"], 3: ["11:00", "22:00"], 4: ["11:00", "22:00"] });
    const threeDays = fixture("three", { 1: ["11:00", "22:00"], 2: ["11:00", "22:00"], 3: ["11:00", "22:00"] });
    expect(isOpen(fourDays, noon)).toBe(true);
    expect(isOpen(threeDays, noon)).toBe(false);
  });

  it("tries categories in order", () => {
    const lunch = fixture("lunch", { 2: ["11:00", "22:00"] }, ["lunch"]);
    const brewery = fixture("brewery", { 2: ["11:00", "22:00"] }, ["brewery"]);
    expect(pickPlace(["lunch", "brewery"], noon, 2, [brewery, lunch])?.place.id).toBe("lunch");
  });

  it("shows a free-time stop instead of a closed place", () => {
    const tiny = [fixture("only-monday-coffee", { 1: ["08:00", "09:00"] }, ["coffee"])];
    const { stops } = buildItinerary(at("14:00", "2027-03-16"), null, tiny);
    expect(stops.filter((s) => s.key !== "tour").every((s) => s.kind === "fallback")).toBe(true);
    expect(stops[0]).toMatchObject({ name: "Explore downtown Aurora", pin: null, directionsUrl: null });
  });
});

describe("buildItinerary with real content", () => {
  it("suggests the first-listed taproom when it's open", () => {
    // 2027-03-16 is a Tuesday; the after stop is 3:15–4:30 PM and Foreign Exchange opens at 3 PM.
    expect(buildItinerary(at("14:00", "2027-03-16")).stops[2].placeId).toBe("foreign-exchange-brewing");
  });

  it("skips taprooms that are closed at that time", () => {
    // Tuesday 2:15–3:30 PM: Foreign Exchange opens at 3 PM and McCarty Mills is closed Tuesdays.
    expect(buildItinerary(at("13:00", "2027-03-16")).stops[2].placeId).toBe("two-brothers-roundhouse");
  });

  it("always includes the venue tour with the venue address", () => {
    for (const t of ["09:00", "11:00", "14:30", "19:00"]) {
      const tour = buildItinerary(at(t)).stops.find((s) => s.key === "tour")!;
      expect(tour).toMatchObject({ kind: "venue", name: "The Poppy Estate", address: venue.address });
      expect(tour.directionsUrl).toContain(encodeURIComponent(venue.address));
    }
  });

  it("excludes the park after it closes", () => {
    expect(availableAttractions(at("11:00"))).toContain("park"); // 13:30–14:30
    expect(availableAttractions(at("17:00"))).not.toContain("park"); // 19:30
  });

  it("defaults to the first available attraction in band order", () => {
    expect(buildItinerary(at("11:00")).attraction).toBe("park");
    expect(buildItinerary(at("14:00")).attraction).toBe("shopping");
    // Evening: the casino comes first.
    expect(buildItinerary(at("17:30")).attraction).toBe("casino");
  });

  it("honors the couple's attraction choice", () => {
    const { stops, attraction } = buildItinerary(at("11:00"), "casino");
    expect(attraction).toBe("casino");
    expect(stops[3]).toMatchObject({ label: "Casino", placeId: "hollywood-casino-aurora" });
  });

  it("ignores an unavailable choice", () => {
    expect(buildItinerary(at("17:30"), "park").attraction).toBe("casino");
  });

  it("numbers pins in stop order, skipping fallback stops", () => {
    const { stops } = buildItinerary(at("11:00"));
    expect(stops.map((s) => s.pin)).toEqual([1, 2, 3, 4]);
    const early = buildItinerary(at("09:00")).stops; // lunch spots open at 11:00
    expect(early[2].kind).toBe("fallback");
    expect(early.map((s) => s.pin)).toEqual([1, 2, null, 3]);
  });
});

describe("buildTourDayUrl", () => {
  it("builds a link with only the details given", () => {
    expect(buildTourDayUrl("https://www.thepoppyestate.com", { time: "11:00" })).toBe(
      "https://www.thepoppyestate.com/tour-day?time=11:00",
    );
    expect(buildTourDayUrl("http://localhost:3000/", { time: "14:30", date: "2027-03-14", names: "  Sam & Alex " })).toBe(
      "http://localhost:3000/tour-day?time=14:30&date=2027-03-14&names=Sam%20%26%20Alex",
    );
  });

  it("round-trips through parseTourParams", () => {
    const url = new URL(buildTourDayUrl("https://x.test", { time: "09:05", date: "2027-01-02", names: "José & Zoë <3" }));
    const p = parseTourParams(Object.fromEntries(url.searchParams));
    expect(p).toMatchObject({ time: "09:05", names: "José & Zoë <3", isExample: false });
    expect(p.date?.iso).toBe("2027-01-02");
  });
});

describe("partOfDay", () => {
  it.each([
    ["11:59", "morning"],
    ["12:00", "afternoon"],
    ["16:59", "afternoon"],
    ["17:00", "evening"],
    ["21:30", "evening"],
  ])("%s is %s", (t, part) => expect(partOfDay(toMinutes(t))).toBe(part));

  it("labels the closing stop by its own time", () => {
    const slot = (t: string) => partOfDay(buildItinerary(at(t)).stops[3].minutes);
    expect(slot("09:00")).toBe("morning"); // 11:30 AM
    expect(slot("11:00")).toBe("afternoon"); // 1:30 PM
    expect(slot("14:30")).toBe("evening"); // 5:00 PM
  });
});

describe("staff-chosen stops", () => {
  const picks = { before: "la-france-bakery", after: "saddle-up-at-q", attraction: "phillips-park-zoo" };

  it("carries chosen places in the link and ignores unknown ids", () => {
    const url = buildTourDayUrl("https://x.test", { time: "17:00", date: "2027-03-17", picks });
    expect(url).toBe("https://x.test/tour-day?time=17:00&date=2027-03-17&before=la-france-bakery&after=saddle-up-at-q&last=phillips-park-zoo");
    expect(parseTourParams(Object.fromEntries(new URL(url).searchParams)).picks).toEqual(picks);
    expect(parseTourParams({ time: "11:00", before: "nowhere", last: "<script>" }).picks).toEqual({ before: null, after: null, attraction: null });
    expect(parseTourParams({ time: "11:00" }).picks).toEqual({ before: null, after: null, attraction: null });
  });

  it("uses the chosen places, with labels that fit each stop", () => {
    const { stops, availableAttractions, attraction } = buildItinerary({ ...parseTourParams({ time: "17:00", date: "2027-03-17" }), picks });
    expect(stops.map((s) => [s.key, s.label, s.placeId])).toEqual([
      ["before", "Sweet treat", "la-france-bakery"],
      ["tour", "Venue tour", "venue"],
      ["after", "Dinner", "saddle-up-at-q"],
      ["attraction", "Park", "phillips-park-zoo"],
    ]);
    // A chosen last stop is fixed, so the couple gets no attraction picker.
    expect(availableAttractions).toEqual([]);
    expect(attraction).toBe("park");
  });

  it("picks automatically for any stop left unchosen", () => {
    const params = parseTourParams({ time: "11:00", date: "2027-03-17" });
    const automatic = buildItinerary(params).stops;
    const mixed = buildItinerary({ ...params, picks: { before: null, after: "arthouse", attraction: null } }).stops;
    expect(mixed[0].placeId).toBe(automatic[0].placeId);
    expect(mixed[2].placeId).toBe("arthouse");
    expect(mixed[3].placeId).toBe(automatic[3].placeId);
  });

  it("can tell staff when a chosen place looks closed", () => {
    // Saddle Up at Q opens at 5 PM, Wednesday–Saturday.
    expect(isOpenForSlot("saddle-up-at-q", "after", parseTourParams({ time: "17:00", date: "2027-03-17" }))).toBe(true);
    expect(isOpenForSlot("saddle-up-at-q", "after", parseTourParams({ time: "10:00", date: "2027-03-17" }))).toBe(false);
  });
});

describe("seasonal places: Christkindlmarket", () => {
  const market = "christkindlmarket-aurora";

  it("is the default last stop on a market day", () => {
    // 2026-12-19 is a Saturday; an 11:00 tour's last stop is 1:30–2:30 PM.
    const { attraction, stops } = buildItinerary(at("11:00", "2026-12-19"));
    expect(attraction).toBe("market");
    expect(stops[3]).toMatchObject({ label: "Holiday market", placeId: market });
  });

  it("is offered alongside the usual attractions in season", () => {
    expect(availableAttractions(at("11:00", "2026-12-19"))).toEqual(["market", "park", "shopping", "casino"]);
  });

  it("is never suggested outside the season or without a date", () => {
    expect(availableAttractions(at("11:00", "2026-11-19"))).not.toContain("market"); // Thursday, day before
    expect(availableAttractions(at("11:00", "2026-12-26"))).not.toContain("market"); // Saturday after
    expect(availableAttractions(at("11:00", "2027-03-13"))).not.toContain("market");
    expect(availableAttractions(at("11:00"))).not.toContain("market");
  });

  it("follows its weekly hours: closed Monday–Wednesday", () => {
    expect(availableAttractions(at("11:00", "2026-12-07"))).not.toContain("market"); // Monday
    expect(availableAttractions(at("11:00", "2026-12-10"))).toContain("market"); // Thursday
  });

  it("uses special hours for listed dates", () => {
    // Mon Dec 21 is open 11–7 by special hours.
    expect(availableAttractions(at("11:00", "2026-12-21"))).toContain("market");
    // Christmas Eve closes at 4 PM: a 2:00 PM tour's last stop (4:30) is too late.
    expect(availableAttractions(at("11:00", "2026-12-24"))).toContain("market");
    expect(availableAttractions(at("14:00", "2026-12-24"))).not.toContain("market");
  });

  it("checks the season by month and day, including wrap-around", () => {
    expect(inSeason("2027-11-20", { from: "11-20", to: "12-24" })).toBe(true);
    expect(inSeason("2027-12-25", { from: "11-20", to: "12-24" })).toBe(false);
    expect(inSeason("2027-01-03", { from: "12-01", to: "01-06" })).toBe(true);
  });
});
