import { describe, expect, it } from "vitest";
import { coupleChoices, DEFAULT_CHOICES, parseDayOfParams, type DayOfChoices } from "./dayof";
import { isValidElement, type ReactNode } from "react";
import { DayOfPdf, dayOfPdfFilename, dayOfPdfResponse, renderDayOfPdf } from "./dayofPdf";

/** Every string the PDF document draws, read from its element tree (the PDF bytes are compressed). */
function pdfText(node: ReactNode): string[] {
  if (typeof node === "string" || typeof node === "number") return [String(node)];
  if (Array.isArray(node)) return node.flatMap(pdfText);
  if (isValidElement<{ children?: ReactNode }>(node)) {
    // Render our own function components (e.g. PdfRow); react-pdf primitives are strings/objects.
    if (typeof node.type === "function") return pdfText((node.type as (p: unknown) => ReactNode)(node.props));
    return pdfText(node.props.children);
  }
  return [];
}
const text = (c: DayOfChoices, mode: "couple" | "staff") => pdfText(DayOfPdf({ choices: c, mode })).join("");
const BEHIND_THE_SCENES = ["Venue access begins", "Vendor arrival TBD", "Bar closes", "Bar reopens", "Salads pre-set", "TPE closes"];

const choices = (over: Partial<DayOfChoices> = {}): DayOfChoices => ({ ...DEFAULT_CHOICES, ...over });

describe("day-of PDF", () => {
  it("renders couple and staff PDFs", async () => {
    for (const mode of ["couple", "staff"] as const) {
      const pdf = await renderDayOfPdf({ choices: choices(), mode });
      expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    }
  }, 30_000);

  it("shows the behind-the-scenes rows in both PDFs, and staff-only rows only in the staff PDF", () => {
    const c = choices({ access: 9 * 60 + 30, overrides: { "tpe-closes": { audience: "staff" } } });
    const couple = text(coupleChoices(c), "couple");
    const staff = text(c, "staff");
    for (const label of BEHIND_THE_SCENES) {
      expect(staff).toContain(label);
      if (label !== "TPE closes") expect(couple).toContain(label);
    }
    expect(couple).not.toContain("TPE closes");
    expect(couple).toContain("9:30am");
    expect(staff).toContain("9:30am");
  });

  it("matches the page: times and custom moments, without the dancing or event-length summary", () => {
    const c = parseDayOfParams({ type: "reception", start: "16:00", service: "buffet", ev: "18:00~15~Hora", rehearsal: "1", date: "2028-10-07" });
    const t = text(c, "couple");
    for (const expected of ["4:00pm", "Guests arrive + cocktail hour begins", "6:00pm", "Hora", "Your moment", " · 15 min", "6:15pm", "Rehearsal day", "Friday, October 6, 2028", "Saturday, October 7, 2028", "11:00pm", "Party is over!"]) {
      expect(t).toContain(expected);
    }
    expect(t).not.toContain("of open dancing");
    expect(t).not.toContain("Estimated 7");
  });

  it("renders every option together", async () => {
    const c = parseDayOfParams(
      {
        type: "reception",
        start: "16:00",
        service: "buffet",
        rehearsal: "1",
        date: "2028-10-07",
        names: "Sam & Alex",
        ev: ["18:00~15~Hora", "16:30~0~Grand entrance"],
        ov: "cake~17:40~Cake + sparklers",
        hide: "toast",
      },
      "staff",
    );
    const pdf = await renderDayOfPdf({ choices: c, mode: "staff" });
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
  }, 30_000);

  it("names the file by wedding date", () => {
    expect(dayOfPdfFilename(choices())).toBe("Day-of-Timeline.pdf");
    expect(dayOfPdfFilename(parseDayOfParams({ date: "2028-10-07" }))).toBe("Day-of-Timeline-2028-10-07.pdf");
  });

  it("responds with a downloadable, unindexed PDF even for bad link values", async () => {
    const res = await dayOfPdfResponse(new URLSearchParams("type=nope&start=25:00&ev=garbage"), "couple");
    expect(res.headers.get("Content-Type")).toBe("application/pdf");
    expect(res.headers.get("Content-Disposition")).toBe('attachment; filename="Day-of-Timeline.pdf"');
    expect(res.headers.get("X-Robots-Tag")).toContain("noindex");
    const body = Buffer.from(await res.arrayBuffer());
    expect(body.subarray(0, 5).toString()).toBe("%PDF-");
  }, 30_000);
});
