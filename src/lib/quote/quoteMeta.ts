import { QUOTE_VALID_DAYS } from "@/content/pricing";
import { todayInVenueTimeZone } from "@/app/contact/schema";
import { addDays, type IsoDate } from "./dates";

/** Issued today on venue time (America/Chicago); valid for `validDays` (QUOTE_VALID_DAYS by default) after that. */
export function quoteDates(now: Date = new Date(), validDays: number = QUOTE_VALID_DAYS): { issuedOn: IsoDate; validThrough: IsoDate } {
  const issuedOn = todayInVenueTimeZone(now);
  return { issuedOn, validThrough: addDays(issuedOn, validDays) };
}
