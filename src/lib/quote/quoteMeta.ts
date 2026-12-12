import { randomBytes } from "node:crypto";
import { QUOTE_VALID_DAYS } from "@/content/pricing";
import { todayInVenueTimeZone } from "@/app/contact/schema";
import { addDays, type IsoDate } from "./dates";

/** Crockford base32: no I, L, O or U, so a number read over the phone is unambiguous. */
const BASE32 = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

export const QUOTE_NUMBER_PATTERN = /^PE-\d{6}-[0-9A-HJKMNP-TV-Z]{4}$/;

/** "PE-270612-4F3A": the event date (YYMMDD) plus 4 random characters. */
export function generateQuoteNumber(eventDate: IsoDate, random: (n: number) => Uint8Array = randomBytes): string {
  const yymmdd = eventDate.slice(2).replaceAll("-", "");
  const suffix = Array.from(random(4), (byte) => BASE32[byte % 32]).join("");
  return `PE-${yymmdd}-${suffix}`;
}

/** Issued today on venue time (America/Chicago); valid for QUOTE_VALID_DAYS after that. */
export function quoteDates(now: Date = new Date()): { issuedOn: IsoDate; validThrough: IsoDate } {
  const issuedOn = todayInVenueTimeZone(now);
  return { issuedOn, validThrough: addDays(issuedOn, QUOTE_VALID_DAYS) };
}
