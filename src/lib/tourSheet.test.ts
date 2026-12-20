import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { appendTourToSheet, type TourSheetRow } from "./tourSheet";

const row: TourSheetRow = {
  bookedAt: "2026-12-20T15:00:00.000Z",
  name: "Isabelle Piotrowski",
  email: "isabelle@example.com",
  phone: "+1 630-555-0100",
  tourDate: "2026-12-27",
  tourTime: "11:00 AM",
  itineraryLink: "https://www.thepoppyestate.com/tour-day?time=11:00&date=2026-12-27&names=Isabelle%20Piotrowski",
  rescheduled: false,
  inviteeUri: "https://api.calendly.com/scheduled_events/abc/invitees/def",
};

describe("appendTourToSheet", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("TOUR_SHEET_URL", "https://script.google.com/macros/s/x/exec");
    vi.stubEnv("TOUR_SHEET_SECRET", "s3cret");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    fetchMock.mockReset();
  });

  it("posts the row with the secret and returns true", async () => {
    fetchMock.mockResolvedValue(new Response('{"ok":true}'));
    await expect(appendTourToSheet(row)).resolves.toBe(true);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://script.google.com/macros/s/x/exec");
    expect(JSON.parse(init.body)).toEqual({ ...row, secret: "s3cret", rescheduled: "No" });
  });

  it("does nothing when the sheet isn't configured", async () => {
    vi.stubEnv("TOUR_SHEET_URL", "");
    await expect(appendTourToSheet(row)).resolves.toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("throws when the script reports an error or returns HTML", async () => {
    fetchMock.mockResolvedValueOnce(new Response('{"ok":false,"error":"unauthorized"}'));
    await expect(appendTourToSheet(row)).rejects.toThrow("unauthorized");
    fetchMock.mockResolvedValueOnce(new Response("<html>oops</html>", { status: 404 }));
    await expect(appendTourToSheet(row)).rejects.toThrow("HTTP 404");
  });
});
