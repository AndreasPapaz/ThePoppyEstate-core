/** One booked tour, as a row in the tour bookings Google Sheet. */
export type TourSheetRow = {
  bookedAt: string;
  name: string;
  email: string;
  phone: string;
  /** "YYYY-MM-DD", venue time. */
  tourDate: string;
  /** e.g. "11:00 AM", venue time. */
  tourTime: string;
  itineraryLink: string;
  rescheduled: boolean;
  /** Calendly invitee URI; the Apps Script skips rows it has already seen. */
  inviteeUri: string;
};

/**
 * Appends a booked tour to the tour bookings Google Sheet through its Apps Script
 * web app (see docs/tour-bookings-google-sheet.md). Returns false without doing
 * anything when the sheet isn't configured; throws on any other failure.
 */
export async function appendTourToSheet(row: TourSheetRow): Promise<boolean> {
  const url = process.env.TOUR_SHEET_URL;
  const secret = process.env.TOUR_SHEET_SECRET;
  if (!url || !secret) return false;

  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ secret, ...row, rescheduled: row.rescheduled ? "Yes" : "No" }),
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });

  const body = await response.text();
  let result: { ok?: boolean; error?: string } | undefined;
  try {
    result = JSON.parse(body);
  } catch {
    // Apps Script returns an HTML page on errors such as a bad deployment URL.
  }
  if (!response.ok || !result?.ok) {
    throw new Error(`Tour sheet append failed (HTTP ${response.status}): ${result?.error ?? body.slice(0, 200)}`);
  }
  return true;
}
