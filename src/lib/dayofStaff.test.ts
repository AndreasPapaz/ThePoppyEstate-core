import { describe, expect, it } from "vitest";
import {
  DEFAULT_CHOICES,
  buildDayOfQuery,
  buildDayOfUrl,
  buildTimeline,
  coupleChoices,
  formatLength,
  parseDayOfLink,
  parseDayOfParams,
  shiftTimeline,
  type DayOfChoices,
} from "./dayof";
import { toMinutes } from "./itinerary";

const h = (clock: string) => toMinutes(clock);
const choices = (over: Partial<DayOfChoices> = {}): DayOfChoices => ({ ...DEFAULT_CHOICES, ...over });
const row = (c: DayOfChoices, key: string, mode: "couple" | "staff" = "staff") => buildTimeline(c, mode).rows.find((r) => r.key === key);
const roundTrip = (c: DayOfChoices, mode: "couple" | "staff" = "staff") => parseDayOfParams(Object.fromEntries(groupParams(buildDayOfQuery(c, { includeAccess: true }))), mode);
function groupParams(query: string): [string, string | string[]][] {
  const sp = new URLSearchParams(query);
  return [...new Set(sp.keys())].map((k) => [k, sp.getAll(k).length > 1 ? sp.getAll(k) : sp.getAll(k)[0]]);
}

describe("staff events", () => {
  const staffLink = {
    sev: ["18:00~30~all~Photo booth opens", "17:45~0~staff~Flip ceremony room", "18:30~30~staff~Bad: staff-only with a length", "19:00~500~all~Too long"],
  };

  it("parses events everyone sees and staff-only events, rejecting bad ones", () => {
    const c = parseDayOfParams(staffLink, "staff");
    expect(c.events.map((e) => [e.description, e.source, e.audience, e.duration])).toEqual([
      ["Photo booth opens", "staff", "couple", 30],
      ["Flip ceremony room", "staff", "staff", 0],
    ]);
  });

  it("never gives couples staff-only events", () => {
    expect(parseDayOfParams(staffLink, "couple").events.map((e) => e.description)).toEqual(["Photo booth opens"]);
  });

  it("shows a staff event plainly to everyone, and a staff-only one only to staff", () => {
    const c = parseDayOfParams(staffLink, "staff");
    const couple = buildTimeline(c, "couple").rows.map((r) => r.label);
    expect(couple).toContain("Photo booth opens");
    expect(couple).not.toContain("Flip ceremony room");
    expect(buildTimeline(c, "staff").rows.map((r) => r.label)).toContain("Flip ceremony room");
  });

  it("lets a staff event with a length move later rows, like a couple's moment", () => {
    const c = parseDayOfParams({ sev: "18:00~30~all~Photo booth opens" }, "staff");
    expect(row(c, "upstairs")?.time).toBe(h("18:30") + 30);
  });

  it("round-trips through the staff link", () => {
    const c = parseDayOfParams(staffLink, "staff");
    expect(roundTrip(c).events.map((e) => [e.description, e.audience])).toEqual(c.events.map((e) => [e.description, e.audience]));
  });
});

describe("row visibility", () => {
  it("shows behind-the-scenes rows to couples unless staff make them staff-only", () => {
    expect(row(parseDayOfParams({}, "staff"), "bar-closes", "couple")?.label).toBe("Bar closes");
    const c = parseDayOfParams({ vis: ["cake~staff", "bar-closes~staff"] }, "staff");
    expect(row(c, "cake", "couple")).toBeUndefined();
    expect(row(c, "bar-closes", "couple")).toBeUndefined();
    expect(row(c, "bar-closes")?.audience).toBe("staff");
    expect(row(c, "bar-closes")?.edited).toBe(true);
  });

  it("gives couples the venue access time staff chose, without an edit", () => {
    const c = parseDayOfParams({ access: "09:30" }, "staff");
    const couple = parseDayOfLink(buildDayOfUrl("https://x.test", c), "couple")!;
    expect(row(couple, "access", "couple")?.time).toBe(h("09:30"));
    expect(row(couple, "vendors", "couple")?.time).toBe(h("09:30"));
    expect(buildDayOfUrl("https://x.test", parseDayOfParams({}, "staff"))).not.toContain("access");
  });

  it("can show venue access to everyone, at the time staff see", () => {
    const c = parseDayOfParams({ vis: "access~all", access: "09:30" }, "staff");
    const couple = parseDayOfLink(buildDayOfUrl("https://x.test", c), "couple")!;
    expect(row(couple, "access", "couple")?.time).toBe(h("09:30"));
  });

  it("drops edits to staff-only rows from couple links", () => {
    const c = parseDayOfParams({ ov: ["bar-closes~22:00~Bar shuts", "cake~19:40~Cake!"], vis: "bar-closes~staff" }, "staff");
    const couple = coupleChoices(c);
    expect(couple.overrides).toEqual({ "bar-closes": { hidden: true }, cake: c.overrides.cake });
    expect(parseDayOfParams({ ov: "bar-closes~22:00~Bar shuts", vis: "bar-closes~staff" }, "couple").overrides).toEqual({ "bar-closes": { hidden: true } });
  });
});

describe("staff notes on rows and events", () => {
  const c = parseDayOfParams(
    { ev: "19:05~20~Tea ceremony", sev: "18:00~0~staff~Flip room", rn: ["bar-closes~Nathan: Stock liquor room", "entrees~Ashley: prep gifts for bride and groom", "ev0~Bring the tea set", "sev0~Use the side door", "nope~x"] },
    "staff",
  );

  it("attaches notes to rows and events for staff", () => {
    expect(row(c, "bar-closes")?.note).toBe("Nathan: Stock liquor room");
    expect(row(c, "entrees")?.note).toBe("Ashley: prep gifts for bride and groom");
    const rows = buildTimeline(c, "staff").rows;
    expect(rows.find((r) => r.label === "Tea ceremony")?.note).toBe("Bring the tea set");
    expect(rows.find((r) => r.label === "Flip room")?.note).toBe("Use the side door");
  });

  it("round-trips notes through the staff link", () => {
    const again = roundTrip(c);
    expect(row(again, "entrees")?.note).toBe("Ashley: prep gifts for bride and groom");
    expect(buildTimeline(again, "staff").rows.find((r) => r.label === "Tea ceremony")?.note).toBe("Bring the tea set");
  });

  it("never shows notes to couples or puts them in couple links", () => {
    expect(buildTimeline(c, "couple").rows.every((r) => r.note === null)).toBe(true);
    const url = buildDayOfUrl("https://x.test", c);
    for (const text of ["Nathan", "Ashley", "tea set", "side door", "rn="]) expect(decodeURIComponent(url)).not.toContain(text);
    expect(parseDayOfParams({ rn: "entrees~Ashley" }, "couple").overrides).toEqual({});
  });
});

describe("whole timeline", () => {
  it("lets staff set the event length, which moves the end and the dancing", () => {
    const c = parseDayOfParams({ len: "480" }, "staff");
    const t = buildTimeline(c);
    expect(t.length).toBe(480);
    expect(t.end).toBe(h("17:00") + 480);
    expect(t.dancingMinutes).toBe(buildTimeline(DEFAULT_CHOICES).dancingMinutes + 60);
    expect(formatLength(480)).toBe("8-hour");
    expect(formatLength(450)).toBe("7½-hour");
    expect(parseDayOfParams({ len: "999" }).length).toBe(420);
    expect(buildDayOfQuery(DEFAULT_CHOICES)).not.toContain("len=");
  });

  it("keeps the staff length in couple links", () => {
    const c = parseDayOfParams({ len: "480" }, "staff");
    expect(parseDayOfLink(buildDayOfUrl("https://x.test", c))!.length).toBe(480);
  });

  it("shifts every time together", () => {
    const c = parseDayOfParams({ ev: "19:05~20~Tea", ov: "cake~19:30~", access: "12:00" }, "staff");
    const shifted = shiftTimeline(c, -30)!;
    expect(shifted.start).toBe(h("16:30"));
    expect(shifted.events[0].time).toBe(h("18:35"));
    expect(shifted.overrides.cake.time).toBe(h("19:00"));
    expect(shifted.access).toBe(h("11:30"));
    const before = buildTimeline(c, "staff").rows.map((r) => r.time);
    const after = buildTimeline(shifted, "staff").rows.map((r) => r.time);
    expect(after).toEqual(before.map((t) => t - 30));
  });

  it("refuses a shift past the allowed start times", () => {
    expect(shiftTimeline(choices({ start: h("18:00") }), 15)).toBeNull();
    expect(shiftTimeline(choices({ start: h("10:00") }), -15)).toBeNull();
  });

  it("carries notes and rehearsal details, with staff notes for staff only", () => {
    const raw = { notes: "Shuttle at 11:15pm", snotes: "Gate code 1234", rtime: "18:00", rnotes: "Meet on the lawn", rehearsal: "1" };
    const staff = parseDayOfParams(raw, "staff");
    expect([staff.notes, staff.staffNotes, staff.rehearsalTime, staff.rehearsalNotes]).toEqual(["Shuttle at 11:15pm", "Gate code 1234", h("18:00"), "Meet on the lawn"]);
    const couple = parseDayOfParams(raw, "couple");
    expect(couple.staffNotes).toBeNull();
    expect(couple.notes).toBe("Shuttle at 11:15pm");
    expect(decodeURIComponent(buildDayOfUrl("https://x.test", staff))).not.toContain("Gate code");
  });
});

describe("a couple row made staff-only", () => {
  it("stays out of couple links and couple pages", () => {
    const c = parseDayOfParams({ vis: "cake~staff", ov: "cake~19:40~Secret cake" }, "staff");
    const url = decodeURIComponent(buildDayOfUrl("https://x.test", c));
    expect(url).toContain("hide=cake");
    expect(url).not.toContain("Secret cake");
    expect(row(parseDayOfLink(url)!, "cake", "couple")).toBeUndefined();
    expect(row(parseDayOfParams({ vis: "cake~staff" }, "couple"), "cake", "couple")).toBeUndefined();
  });
});
