import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { parseDayOfParams } from "@/lib/dayof";
import { DayOfView } from "./DayOfView";

const html = (raw: Record<string, string | string[]>) =>
  renderToStaticMarkup(createElement(DayOfView, { choices: parseDayOfParams(raw, "couple") }));

describe("view-only day-of page", () => {
  const page = html({
    type: "reception",
    start: "16:00",
    service: "buffet",
    rehearsal: "1",
    date: "2028-10-07",
    names: "Sam & Alex",
    ev: "18:00~15~Hora",
    ov: "cake~17:40~Cake + sparklers",
    hide: "toast",
    access: "09:30",
  });

  it("shows the couple's timeline with staff edits and their moments", () => {
    for (const text of ["Sam &amp; Alex", "Rehearsal day", "Friday, October 6, 2028", "Hora", "Your moment · 15 min", "Cake + sparklers", "5:40pm", "Party is over!"]) {
      expect(page).toContain(text);
    }
    expect(page).not.toContain("Welcome toast");
  });

  it("has nothing to edit, no staff-only rows and no way back to the builder", () => {
    for (const tag of ["<input", "<select", "<textarea", "<button", "<form"]) expect(page).not.toContain(tag);
    for (const text of ["Behind the scenes", "access="]) expect(page).not.toContain(text);
    for (const text of ["Venue access begins", "Vendor arrival TBD", "Bar closes", "TPE closes"]) expect(page).toContain(text);
    expect(page).not.toMatch(/href="\/dayof-itinerary(\?|")/);
  });

  it("links to the couple PDF of the same timeline", () => {
    expect(page).toContain('href="/dayof-itinerary/pdf?type=reception&amp;start=16:00');
    expect(page).toContain("ev=18:00~15~Hora");
  });
});

describe("view-only page and staff content", () => {
  it("never shows staff-only events, rows, notes or staff notes, even when handed them", () => {
    const staff = parseDayOfParams(
      { sev: ["18:00~0~staff~Flip room", "18:10~0~all~Photo booth"], vis: "cake~staff", rn: "entrees~Ashley: prep gifts", snotes: "Gate code", notes: "Shuttle at 11:15pm" },
      "staff",
    );
    const page = renderToStaticMarkup(createElement(DayOfView, { choices: staff }));
    for (const text of ["Flip room", "Cake cutting", "Ashley", "Gate code"]) expect(page).not.toContain(text);
    for (const text of ["Photo booth", "Shuttle at 11:15pm"]) expect(page).toContain(text);
  });
});
