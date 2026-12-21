import { describe, expect, it } from "vitest";
import {
  accessOptions,
  buildDayOfQuery,
  buildDayOfUrl,
  buildTimeline,
  checkEvent,
  DEFAULT_CHOICES,
  formatDayOfTime,
  formatDuration,
  parseDayOfLink,
  parseDayOfParams,
  parseEventParam,
  parseOverrideParam,
  rehearsalDate,
  parseDate,
  resolveAccess,
  type CustomEvent,
  type DayOfChoices,
  type DayOfMode,
} from "./dayof";
import { formatTime, toHHMM, toMinutes } from "./itinerary";

const h = (clock: string) => toMinutes(clock);
const choices = (over: Partial<DayOfChoices> = {}): DayOfChoices => ({ ...DEFAULT_CHOICES, ...over });
const ev = (id: string, clock: string, duration: number, description = id): CustomEvent => ({
  id,
  description,
  time: h(clock) < 360 ? h(clock) + 1440 : h(clock),
  duration,
  source: "couple",
  audience: "couple",
});
/** Timeline as "5:00pm Ceremony onsite" lines. */
const lines = (c: DayOfChoices, mode: DayOfMode = "couple") =>
  buildTimeline(c, mode).rows.map((r) => `${formatDayOfTime(r.time)} ${r.label}`);
const timeOf = (c: DayOfChoices, label: string, mode: DayOfMode = "couple") => {
  const row = buildTimeline(c, mode).rows.find((r) => r.label === label);
  return row ? formatDayOfTime(row.time) : undefined;
};

describe("time helpers", () => {
  it("formats wedding-day minutes, including past midnight", () => {
    expect(formatDayOfTime(17 * 60)).toBe("5:00pm");
    expect(formatDayOfTime(1440)).toBe("12:00am");
    expect(formatDayOfTime(1500)).toBe("1:00am");
    expect(formatDayOfTime(12 * 60)).toBe("12:00pm");
    expect(formatDayOfTime(9 * 60 + 30)).toBe("9:30am");
  });

  it("formats durations", () => {
    expect(formatDuration(195)).toBe("3h 15m");
    expect(formatDuration(180)).toBe("3h 0m");
    expect(formatDuration(70)).toBe("1h 10m");
  });

  it("leaves the tour-day helpers working past midnight", () => {
    expect(formatTime(1500)).toBe("1:00 AM");
    expect(toHHMM(h("17:05"))).toBe("17:05");
  });
});

describe("buildTimeline: template", () => {
  it("builds the plated 7-hour 5:00pm onsite ceremony timeline", () => {
    expect(lines(choices())).toEqual([
      "12:00pm Venue access begins",
      "12:00pm Vendor arrival TBD",
      "5:00pm Ceremony onsite",
      "5:30pm Ceremony ends + cocktail hour begins",
      "5:30pm Plate of apps + drink of choice in bridal suite for couple",
      "6:15pm 15 minute call for cocktail hour bar",
      "6:30pm Cocktail hour ends, DJ invites guests upstairs",
      "6:45pm Guests seated upstairs, wedding party gets ready for introductions",
      "6:45pm Bar closes",
      "6:45pm Salads pre-set",
      "6:50pm Wedding party + family introductions",
      "6:55pm Cake cutting",
      "7:00pm Welcome toast + blessing",
      "7:05pm Salads cleared",
      "7:15pm Entrees served",
      "7:35pm After last table is plated, speeches",
      "7:45pm Guests invited back downstairs for dancing, dessert + coffee",
      "7:45pm Bar reopens",
      "8:00pm First dance",
      "8:00pm Father/daughter dance",
      "8:00pm Mother/son dance",
      "8:15pm Open dance floor",
      "11:30pm Last call for bar",
      "11:45pm Bar closes",
      "12:00am Party is over!",
      "1:00am TPE closes",
    ]);
    const t = buildTimeline(choices());
    expect(t.dancingMinutes).toBe(195);
    expect(t.shortDancing).toBe(false);
    expect(t.rows.filter((r) => r.kind === "note").map((r) => r.label)).toEqual([
      "Vendor arrival TBD",
      "Plate of apps + drink of choice in bridal suite for couple",
      "Bar closes",
      "Salads pre-set",
      "Bar reopens",
      "Father/daughter dance",
      "Mother/son dance",
    ]);
  });

  it("swaps in the buffet dinner rows", () => {
    const buffet = lines(choices({ service: "buffet" }));
    expect(buffet).toContain("7:05pm Tables dismissed to buffet in numerical order, starting with head table");
    expect(buffet).toContain("7:30pm After last table goes through buffet, speeches");
    expect(buffet.some((l) => /Salads|Entrees|is plated/.test(l))).toBe(false);
    const shared = (l: string) => !/7:05pm|7:15pm|7:30pm|7:35pm|Salads pre-set/.test(l);
    expect(buffet.filter(shared)).toEqual(lines(choices()).filter(shared));
  });

  it("moves every row with the start time, except venue access and vendor arrival", () => {
    const dayRows = (c: DayOfChoices) => buildTimeline(c).rows.filter((r) => r.key !== "access" && r.key !== "vendors").map((r) => r.time);
    expect(dayRows(choices({ start: h("16:00") }))).toEqual(dayRows(choices()).map((t) => t - 60));
    expect(timeOf(choices({ start: h("16:00") }), "Venue access begins")).toBe("12:00pm");
    expect(timeOf(choices({ start: h("16:00") }), "Party is over!")).toBe("11:00pm");
  });

  it("every event is an estimated 7 hours", () => {
    const t = buildTimeline(choices());
    expect(t.end - t.start).toBe(7 * 60);
    expect(timeOf(choices(), "Last call for bar")).toBe("11:30pm");
    expect(timeOf(choices({ start: h("10:00") }), "Party is over!")).toBe("5:00pm");
  });

  it("reception only starts at guest arrival with no ceremony", () => {
    const rec = choices({ eventType: "reception" });
    const l = lines(rec);
    expect(l[2]).toBe("5:00pm Guests arrive + cocktail hour begins");
    expect(l.some((x) => x.includes("Ceremony"))).toBe(false);
    expect(timeOf(rec, "15 minute call for cocktail hour bar")).toBe("5:45pm");
    expect(timeOf(rec, "Open dance floor")).toBe("7:45pm");
    expect(timeOf(rec, "Last call for bar")).toBe("11:30pm");
    expect(timeOf(rec, "Party is over!")).toBe("12:00am");
    expect(buildTimeline(rec).dancingMinutes).toBe(225);
  });

  it("couples see the behind-the-scenes rows too", () => {
    expect(lines(choices())).toEqual(lines(choices(), "staff"));
    expect(buildTimeline(choices()).access).toBeNull();
  });

  it("staff view has the behind-the-scenes rows, shown to everyone by default", () => {
    const staff = lines(choices(), "staff");
    expect(staff[0]).toBe("12:00pm Venue access begins");
    expect(staff[1]).toBe("12:00pm Vendor arrival TBD");
    expect(staff).toContain("6:45pm Bar closes");
    expect(staff).toContain("6:45pm Salads pre-set");
    expect(staff).toContain("7:45pm Bar reopens");
    expect(staff).toContain("11:45pm Bar closes");
    expect(staff.at(-1)).toBe("1:00am TPE closes");
    expect(buildTimeline(choices(), "staff").rows.filter((r) => r.audience === "staff")).toHaveLength(0);
  });

  it("staff view has no salad pre-set for buffet", () => {
    expect(lines(choices({ service: "buffet" }), "staff")).not.toContain("6:45pm Salads pre-set");
  });

  it("staff choose venue access", () => {
    expect(timeOf(choices({ access: h("09:30") }), "Venue access begins", "staff")).toBe("9:30am");
  });
});

describe("venue access options", () => {
  it("lists 8:00am up to the start in 30-minute steps", () => {
    expect(accessOptions(h("10:00")).map(formatDayOfTime)).toEqual(["8:00am", "8:30am", "9:00am", "9:30am"]);
    expect(accessOptions(h("17:00"))).toHaveLength(18);
  });

  it("defaults to 12:00pm, or the earliest when noon isn't before the start", () => {
    expect(resolveAccess(null, h("17:00"))).toBe(h("12:00"));
    expect(resolveAccess(null, h("12:00"))).toBe(h("08:00"));
    expect(resolveAccess(h("16:30"), h("16:00"))).toBe(h("12:00"));
  });
});

describe("buildTimeline: custom events", () => {
  it("a 20-minute tea ceremony before dinner pushes later rows and shrinks dancing", () => {
    const c = choices({ events: [ev("tea", "19:05", 20, "Tea ceremony")] });
    const l = lines(c);
    const i = l.indexOf("7:00pm Welcome toast + blessing");
    expect(l.slice(i, i + 4)).toEqual([
      "7:00pm Welcome toast + blessing",
      "7:05pm Tea ceremony",
      "7:25pm Salads cleared",
      "7:35pm Entrees served",
    ]);
    expect(timeOf(c, "Open dance floor")).toBe("8:35pm");
    expect(timeOf(c, "Last call for bar")).toBe("11:30pm");
    expect(timeOf(c, "Party is over!")).toBe("12:00am");
    expect(formatDuration(buildTimeline(c).dancingMinutes)).toBe("2h 55m");
    expect(buildTimeline(c).rows.find((r) => r.custom)?.custom?.id).toBe("tea");
  });

  it("an event during dancing moves nothing but takes dancing time", () => {
    const base = buildTimeline(choices()).rows.map((r) => [r.key, r.time]);
    const t = buildTimeline(choices({ events: [ev("hora", "21:30", 15, "Hora")] }));
    expect(t.rows.filter((r) => !r.custom).map((r) => [r.key, r.time])).toEqual(base);
    expect(formatDuration(t.dancingMinutes)).toBe("3h 0m");
  });

  it("a note with no duration sits between rows and moves nothing", () => {
    const c = choices({ events: [ev("money", "20:05", 0, "Money dance")] });
    const l = lines(c);
    const i = l.indexOf("8:05pm Money dance");
    expect(l[i - 1]).toBe("8:00pm Mother/son dance");
    expect(l[i + 1]).toBe("8:15pm Open dance floor");
    expect(buildTimeline(c).dancingMinutes).toBe(195);
  });

  it("an event before the start sits at the top and moves nothing", () => {
    const c = choices({ events: [ev("look", "15:30", 30, "First look photos")] });
    expect(lines(c).slice(2, 4)).toEqual(["3:30pm First look photos", "5:00pm Ceremony onsite"]);
    expect(buildTimeline(c).dancingMinutes).toBe(195);
  });

  it("an event at or after last call moves nothing", () => {
    const c = choices({ events: [ev("sparklers", "23:45", 10, "Sparkler exit")] });
    expect(lines(c)).toContain("11:45pm Sparkler exit");
    expect(buildTimeline(c).dancingMinutes).toBe(195);
  });

  it("a custom event comes before a template row at the same time", () => {
    const l = lines(choices({ events: [ev("note", "17:30", 0, "Doves released")] }));
    expect(l.slice(3, 5)).toEqual(["5:30pm Doves released", "5:30pm Ceremony ends + cocktail hour begins"]);
  });

  it("rejects an event after the party ends", () => {
    const late = ev("late", "00:30", 0, "After party");
    const t = buildTimeline(choices({ events: [late] }));
    expect(t.rejected).toEqual([{ event: late, reason: "after-end" }]);
    expect(t.rows.some((r) => r.custom)).toBe(false);
    expect(checkEvent(choices(), late)).toBe("after-end");
  });

  it("warns under 90 minutes of dancing", () => {
    // 195 minutes of dancing; two events take 120 of them.
    const c = choices({ events: [ev("a", "19:05", 60), ev("b", "19:10", 60)] });
    const t = buildTimeline(c);
    expect(t.dancingMinutes).toBe(75);
    expect(t.shortDancing).toBe(true);
    expect(t.rejected).toEqual([]);
  });

  it("refuses an event that would leave less than no dancing", () => {
    const full = choices({ events: [ev("a", "19:05", 60), ev("b", "19:10", 60), ev("c", "19:15", 60)] });
    expect(buildTimeline(full).dancingMinutes).toBe(15);
    const tooMuch = ev("x", "19:20", 60);
    expect(checkEvent(full, tooMuch)).toBe("no-fit");
    const t = buildTimeline({ ...full, events: [...full.events, tooMuch] });
    expect(t.rejected.map((r) => r.reason)).toEqual(["no-fit"]);
    expect(t.dancingMinutes).toBe(15);
    expect(checkEvent(full, ev("d", "21:00", 15))).toBeNull();
    expect(checkEvent(full, ev("e", "21:00", 20))).toBe("no-fit");
  });

  it("editing an event checks it in place of its old version", () => {
    const tea = ev("tea", "19:05", 20);
    expect(checkEvent(choices({ events: [tea] }), { ...tea, duration: 30 })).toBeNull();
  });
});

describe("dates", () => {
  it("rehearsal is the day before the wedding", () => {
    const wedding = parseDate("2028-10-07")!;
    expect(wedding.label).toBe("Saturday, October 7, 2028");
    expect(rehearsalDate(wedding)?.label).toBe("Friday, October 6, 2028");
    expect(rehearsalDate(parseDate("2028-03-01")!)?.iso).toBe("2028-02-29");
  });
});

describe("parseDayOfParams", () => {
  it("defaults to onsite ceremony, 5:00pm, plated, rehearsal off", () => {
    expect(parseDayOfParams({})).toEqual(DEFAULT_CHOICES);
  });

  it("reads every choice", () => {
    const c = parseDayOfParams({
      type: "reception",
      start: "16:00",
      hours: "6",
      service: "buffet",
      rehearsal: "1",
      date: "2028-10-07",
      names: "  Sam & Alex  ",
      ev: ["19:05~20~Tea ceremony", "00:15~0~Late note"],
    });
    expect(c).toMatchObject({ eventType: "reception", start: h("16:00"), service: "buffet", rehearsal: true, names: "Sam & Alex" });
    expect(c.date?.iso).toBe("2028-10-07");
    expect(c.events).toEqual([
      { id: "ev0", description: "Tea ceremony", time: h("19:05"), duration: 20, source: "couple", audience: "couple" },
      { id: "ev1", description: "Late note", time: 1455, duration: 0, source: "couple", audience: "couple" },
    ]);
  });

  it("ignores an hours value from older links", () => {
    const t = buildTimeline(parseDayOfParams({ hours: "6" }));
    expect(t.end - t.start).toBe(7 * 60);
  });

  it.each(["10:00", "18:00"])("accepts boundary start %s", (start) => {
    expect(parseDayOfParams({ start }).start).toBe(h(start));
  });

  it.each(["17:03", "09:55", "18:05", "25:00", "five"])("rejects start %s", (start) => {
    expect(parseDayOfParams({ start }).start).toBe(DEFAULT_CHOICES.start);
  });

  it("falls back per field on bad values and drops invalid events one by one", () => {
    const c = parseDayOfParams({ type: "elopement", start: "25:00", hours: "9", service: "buffet", ev: ["19:05~~", "19:05~20~Tea", "19:07~0~Off step"] });
    expect(c.eventType).toBe("ceremony");
    expect(c.start).toBe(DEFAULT_CHOICES.start);
    expect(c).not.toHaveProperty("hours");
    expect(c.service).toBe("buffet");
    expect(c.events.map((e) => e.description)).toEqual(["Tea"]);
  });

  it.each([
    ["19:05~7~Odd duration"],
    ["19:05~65~Too long"],
    ["19:05~20~" + "x".repeat(61)],
    ["19:05~20~   "],
    ["nope"],
  ])("drops invalid event %s", (value) => {
    expect(parseEventParam(value, "x")).toBeNull();
  });

  it("keeps a ~ inside a description", () => {
    expect(parseEventParam("19:05~0~Tea ~ cake", "x")?.description).toBe("Tea ~ cake");
  });

  it("keeps at most 8 events", () => {
    const evs = Array.from({ length: 9 }, (_, i) => `18:0${i}~0~E${i}`.replace(/18:0(\d)/, (_m, d) => `18:${String(d * 5).padStart(2, "0")}`));
    expect(parseDayOfParams({ ev: evs }).events.map((e) => e.description)).toEqual(["E0", "E1", "E2", "E3", "E4", "E5", "E6", "E7"]);
  });

  it("trims names to 60 characters and keeps markup as plain text", () => {
    expect(parseDayOfParams({ names: "a".repeat(80) }).names).toHaveLength(60);
    expect(parseDayOfParams({ names: "<script>alert(1)</script>" }).names).toBe("<script>alert(1)</script>");
  });

  it("drops an invalid date", () => {
    expect(parseDayOfParams({ date: "2028-02-30" }).date).toBeNull();
  });

  it("reads access only for staff", () => {
    expect(parseDayOfParams({ access: "09:30" }).access).toBeNull();
    expect(parseDayOfParams({ access: "09:30" }, "staff").access).toBe(h("09:30"));
    expect(parseDayOfParams({ access: "09:15" }, "staff").access).toBeNull();
  });
});

describe("links", () => {
  const full = choices({
    eventType: "reception",
    start: h("16:00"),
    service: "buffet",
    rehearsal: true,
    date: parseDate("2028-10-07"),
    names: "Sam & Alex",
    events: [ev("ev0", "19:05", 20, "Tea ~ ceremony"), ev("ev1", "00:15", 0, "Late")],
    access: h("09:30"),
  });

  it("round-trips a timeline through its link", () => {
    const url = buildDayOfUrl("https://www.thepoppyestate.com/", full);
    expect(url.startsWith("https://www.thepoppyestate.com/dayof-itinerary?type=reception&start=16:00&service=buffet")).toBe(true);
    // The access time isn't in couple links, but venue access and vendor arrival keep the time staff chose.
    const pinned = { access: { time: h("09:30") }, vendors: { time: h("09:30") } };
    expect(parseDayOfLink(url)).toEqual({ ...full, access: null, overrides: pinned });
    expect(parseDayOfLink(url, "staff")).toEqual({ ...full, access: null, overrides: pinned });
  });

  it("leaves access out of couple links but includes it for staff when asked", () => {
    expect(buildDayOfQuery(full)).not.toContain("access");
    expect(buildDayOfQuery(full, { includeAccess: true })).toContain("access=09:30");
    expect(parseDayOfLink("?" + buildDayOfQuery(full, { includeAccess: true }), "staff")?.access).toBe(h("09:30"));
  });

  it("parses a pasted query or rejects empty input", () => {
    expect(parseDayOfLink("type=reception&start=16:00")?.eventType).toBe("reception");
    expect(parseDayOfLink("   ")).toBeNull();
    expect(parseDayOfLink("https://")).toBeNull();
  });
});

describe("staff row edits", () => {
  it("a custom time pins only that row", () => {
    const base = buildTimeline(choices()).rows;
    const c = choices({ overrides: { cake: { time: h("19:30") } } });
    const l = lines(c);
    const i = l.indexOf("7:30pm Cake cutting");
    expect(l[i - 1]).toBe("7:15pm Entrees served");
    expect(l[i + 1]).toBe("7:35pm After last table is plated, speeches");
    const moved = buildTimeline(c).rows.filter((r) => r.key !== "cake").map((r) => [r.key, r.time]);
    expect(moved).toEqual(base.filter((r) => r.key !== "cake").map((r) => [r.key, r.time]));
    expect(buildTimeline(c).rows.find((r) => r.key === "cake")?.edited).toBe(true);
  });

  it("renames a row at the same time", () => {
    const c = choices({ overrides: { toast: { label: "Welcome toast by the father of the bride" } } });
    expect(lines(c)).toContain("7:00pm Welcome toast by the father of the bride");
  });

  it("removes a row and lists it for restoring", () => {
    const t = buildTimeline(choices({ overrides: { cake: { hidden: true } } }));
    expect(t.rows.some((r) => r.key === "cake")).toBe(false);
    expect(t.removed).toEqual([{ key: "cake", label: "Cake cutting" }]);
    expect(lines(choices({ overrides: {} }))).toContain("6:55pm Cake cutting");
  });

  it("couple view only lists removed rows couples see", () => {
    const c = choices({ overrides: { "tpe-closes": { hidden: true, audience: "staff" }, cake: { hidden: true } } });
    expect(buildTimeline(c).removed.map((r) => r.key)).toEqual(["cake"]);
    expect(buildTimeline(c, "staff").removed.map((r) => r.key)).toEqual(["cake", "tpe-closes"]);
  });

  it("uses a pinned dance floor for dancing time", () => {
    const t = buildTimeline(choices({ overrides: { dance: { time: h("20:30") } } }));
    expect(formatDuration(t.dancingMinutes)).toBe("3h 0m");
  });

  it("pins don't change whether a moment fits", () => {
    const tea = ev("tea", "19:05", 20);
    expect(checkEvent(choices({ overrides: { dance: { time: h("23:25") } } }), tea)).toBeNull();
  });

  it("edits added events as events, and every other row (venue access too) through row edits", () => {
    const rows = buildTimeline(choices({ events: [ev("tea", "19:05", 20)] }), "staff").rows;
    expect(rows.find((r) => r.custom)?.editable).toBe(false);
    expect(rows.find((r) => r.key === "access")?.editable).toBe(true);
    expect(rows.find((r) => r.key === "toast")?.editable).toBe(true);
  });

  it("reads and writes edits in the link, dropping bad ones", () => {
    const c = parseDayOfParams({
      ov: ["cake~19:30~Cake + sparklers", "toast~~Toast", "dance~20:30~", "nope~19:30~X", "cake2~19:07~Y", "entrees~19:07~", "speeches-plated~~" + "x".repeat(81)],
      hide: ["salads-cleared", "bogus"],
    });
    expect(c.overrides).toEqual({
      cake: { time: h("19:30"), label: "Cake + sparklers" },
      toast: { label: "Toast" },
      dance: { time: h("20:30") },
      "salads-cleared": { hidden: true },
    });
    const again = parseDayOfLink("?" + buildDayOfQuery(c));
    expect(again?.overrides).toEqual(c.overrides);
  });

  it("parses an override value", () => {
    expect(parseOverrideParam("cake~19:30~")).toEqual({ id: "cake", override: { time: h("19:30") } });
    expect(parseOverrideParam("cake~~")).toBeNull();
    expect(parseOverrideParam("cake")).toBeNull();
  });
});
