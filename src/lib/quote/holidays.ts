/**
 * Holiday weekends: the Friday–Sunday around each of 14 holidays, which are
 * priced at the Saturday venue rental rate. Dates are computed for any year,
 * so nothing needs updating annually.
 */
import { addDays, isoDate, weekdayOf, yearOf, type IsoDate } from "./dates";

export type Holiday = { name: string; date: IsoDate };

/** The nth (1-based) given weekday (0 = Sunday) of a month. */
function nthWeekday(year: number, month: number, weekday: number, n: number): IsoDate {
  const first = isoDate(year, month, 1);
  const offset = (weekday - weekdayOf(first) + 7) % 7;
  return addDays(first, offset + (n - 1) * 7);
}

/** The last given weekday of a month. */
function lastWeekday(year: number, month: number, weekday: number): IsoDate {
  const last = addDays(isoDate(year, month + 1, 1), -1);
  const offset = (weekdayOf(last) - weekday + 7) % 7;
  return addDays(last, -offset);
}

/** Easter Sunday (Gregorian), by the anonymous Meeus/Jones/Butcher algorithm. */
export function easterSunday(year: number): IsoDate {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return isoDate(year, month, day);
}

const SUN = 0;
const MON = 1;
const THU = 4;

/** The 14 holidays that make a holiday weekend, in calendar order. */
export function holidaysIn(year: number): Holiday[] {
  const holidays: Holiday[] = [
    { name: "New Year's Day", date: isoDate(year, 1, 1) },
    { name: "Martin Luther King Jr. Day", date: nthWeekday(year, 1, MON, 3) },
    { name: "Presidents Day", date: nthWeekday(year, 2, MON, 3) },
    { name: "Easter", date: easterSunday(year) },
    { name: "Mother's Day", date: nthWeekday(year, 5, SUN, 2) },
    { name: "Memorial Day", date: lastWeekday(year, 5, MON) },
    { name: "Juneteenth", date: isoDate(year, 6, 19) },
    { name: "Independence Day", date: isoDate(year, 7, 4) },
    { name: "Labor Day", date: nthWeekday(year, 9, MON, 1) },
    { name: "Columbus / Indigenous Peoples' Day", date: nthWeekday(year, 10, MON, 2) },
    { name: "Halloween", date: isoDate(year, 10, 31) },
    { name: "Veterans Day", date: isoDate(year, 11, 11) },
    { name: "Thanksgiving", date: nthWeekday(year, 11, THU, 4) },
    { name: "Christmas", date: isoDate(year, 12, 25) },
  ];
  return holidays.sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Days from a holiday to the Friday of its holiday weekend, by its weekday:
 * Fri–Sun → the weekend it falls in; Mon/Tue → the weekend before;
 * Wed/Thu → the weekend after (so Thanksgiving gets the weekend after).
 */
const FRIDAY_OFFSET = [-2, -3, -4, 2, 1, 0, -1]; // indexed Sun..Sat

/** The Friday–Sunday holiday weekend for a holiday. */
export function holidayWeekendFor(holiday: IsoDate): { friday: IsoDate; saturday: IsoDate; sunday: IsoDate } {
  const friday = addDays(holiday, FRIDAY_OFFSET[weekdayOf(holiday)]);
  return { friday, saturday: addDays(friday, 1), sunday: addDays(friday, 2) };
}

/**
 * The holiday whose weekend contains `date`, or null. Looks at neighboring
 * years too: New Year's Day on a Monday or Tuesday claims the previous
 * December's weekend.
 */
export function holidayWeekendOf(date: IsoDate): Holiday | null {
  const year = yearOf(date);
  for (const y of [year - 1, year, year + 1]) {
    for (const holiday of holidaysIn(y)) {
      const { friday, sunday } = holidayWeekendFor(holiday.date);
      if (date >= friday && date <= sunday) return holiday;
    }
  }
  return null;
}

export function isHolidayWeekend(date: IsoDate): boolean {
  return holidayWeekendOf(date) !== null;
}
