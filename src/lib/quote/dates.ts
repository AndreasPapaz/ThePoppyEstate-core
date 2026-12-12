/**
 * Calendar-date helpers for plain "YYYY-MM-DD" strings. Everything is done in
 * UTC on day numbers, so the result never depends on the server's time zone.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export type IsoDate = string;

/** Days since 1970-01-01 for a valid ISO date, or null. */
export function toDayNumber(date: IsoDate): number | null {
  const match = ISO_DATE.exec(date);
  if (!match) return null;
  const [y, m, d] = match.slice(1).map(Number);
  const ms = Date.UTC(y, m - 1, d);
  const check = new Date(ms);
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== m - 1 || check.getUTCDate() !== d) return null;
  return ms / DAY_MS;
}

export function fromDayNumber(day: number): IsoDate {
  return new Date(day * DAY_MS).toISOString().slice(0, 10);
}

export function isoDate(year: number, month: number, day: number): IsoDate {
  return fromDayNumber(Date.UTC(year, month - 1, day) / DAY_MS);
}

export function addDays(date: IsoDate, days: number): IsoDate {
  const day = toDayNumber(date);
  if (day === null) throw new Error(`Invalid date: ${date}`);
  return fromDayNumber(day + days);
}

/** 0 = Sunday … 6 = Saturday. */
export function weekdayOf(date: IsoDate): number {
  const day = toDayNumber(date);
  if (day === null) throw new Error(`Invalid date: ${date}`);
  // 1970-01-01 was a Thursday (4).
  return (((day + 4) % 7) + 7) % 7;
}

export function yearOf(date: IsoDate): number {
  return Number(date.slice(0, 4));
}

export function monthOf(date: IsoDate): number {
  return Number(date.slice(5, 7));
}

const LONG_DATE = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC",
  month: "long",
  day: "numeric",
  year: "numeric",
});

/** "June 12, 2027". */
export function formatLongDate(date: IsoDate): string {
  const day = toDayNumber(date);
  if (day === null) return date;
  return LONG_DATE.format(new Date(day * DAY_MS));
}

const WEEKDAY_LONG_DATE = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC",
  weekday: "long",
  month: "long",
  day: "numeric",
  year: "numeric",
});

/** "Saturday, June 12, 2027". */
export function formatWeekdayDate(date: IsoDate): string {
  const day = toDayNumber(date);
  if (day === null) return date;
  return WEEKDAY_LONG_DATE.format(new Date(day * DAY_MS));
}
