/** The venue's 30-minute tour booking page on Calendly. */
export const TOUR_BOOKING_URL = "https://calendly.com/thepoppyestate/30min";

/** The tour booking link, opened on the month of `today` (YYYY-MM-DD, venue time). */
export function tourBookingUrl(today: string): string {
  return `${TOUR_BOOKING_URL}?back=1&month=${today.slice(0, 7)}`;
}
