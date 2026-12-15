import { todayInVenueTimeZone } from "@/app/contact/schema";

/** The current tour promotion, shown in the site-wide banner and beside "Book a tour" on the quote estimator. */
export const tourPromo = {
  message: "Complete a tour by 1/1/2027 and receive 30% off your rental",
  /** Where the site-wide banner links. */
  href: "/contact",
  /** Last day (venue time, YYYY-MM-DD) the promotion is shown, inclusive. */
  lastDay: "2027-01-01",
};

export function isTourPromoActive(now: Date = new Date()): boolean {
  return todayInVenueTimeZone(now) <= tourPromo.lastDay;
}
