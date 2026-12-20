import { describe, expect, it } from "vitest";
import { DEFAULT_CHOICES, parseDayOfParams, type DayOfChoices } from "./dayof";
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
const STAFF_ONLY = ["Venue access begins", "Vendor arrival TBD", "Bar closes", "Bar reopens", "Salads pre-set", "TPE closes"];

const choices = (over: Partial<DayOfChoices> = {}): DayOfChoices => ({ ...DEFAULT_CHOICES, ...over });

describe("day-of PDF", () => {
  it("renders couple and staff PDFs", async () => {
    for (const mode of ["couple", "staff"] as const) {
      const pdf = await renderDayOfPdf({ choices: choices(), mode });
      expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    }
  }, 30_000);

  it("shows behind-the-scenes rows only in the staff PDF", () => {
    const couple = text(choices(), "couple");
    const staff = text(choices({ access: 9 * 60 + 30 }), "staff");
    for (const label of STAFF_ONLY) {
      expect(couple).not.toContain(label);
      expect(staff).toContain(label);
    }
    expect(staff).toContain("9:30am");
  });

  it("matches the page: times, custom moments, dancing and the 7-hour note", () => {
    const c = parseDayOfParams({ type: "reception", start: "16:00", service: "buffet", ev: "18:00~15~Hora", rehearsal: "1", date: "2028-10-07" });
    const t = text(c, "couple");
    for (const expected of ["4:00pm", "Guests arrive + cocktail hour begins", "6:00pm", "Hora", "Your moment", " · 15 min", "6:15pm", "3h 30m of open dancing", "Estimated 7", "Rehearsal day", "Friday, October 6, 2028", "Saturday, October 7, 2028", "11:00pm", "Party is over!"]) {
      expect(t).toContain(expected);
    }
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
