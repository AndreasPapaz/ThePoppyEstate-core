import { describe, expect, it } from "vitest";
import { addDays, formatLongDate, toDayNumber, weekdayOf } from "./dates";
import { easterSunday, holidaysIn, holidayWeekendFor, holidayWeekendOf, isHolidayWeekend } from "./holidays";

const weekend = (friday: string) => ({ friday, saturday: addDays(friday, 1), sunday: addDays(friday, 2) });
const dateOf = (year: number, name: string) => holidaysIn(year).find((h) => h.name === name)!.date;

describe("date helpers", () => {
  it("knows weekdays and rejects impossible dates", () => {
    expect(weekdayOf("2027-06-12")).toBe(6); // Saturday
    expect(weekdayOf("1970-01-01")).toBe(4); // Thursday
    expect(toDayNumber("2027-02-30")).toBeNull();
    expect(toDayNumber("June 12")).toBeNull();
    expect(formatLongDate("2027-06-12")).toBe("June 12, 2027");
  });
});

describe("holiday dates", () => {
  it("computes Easter", () => {
    expect([2026, 2027, 2028, 2029, 2030].map(easterSunday)).toEqual([
      "2026-04-05",
      "2027-03-28",
      "2028-04-16",
      "2029-04-01",
      "2030-04-21",
    ]);
  });

  it("computes Thanksgiving", () => {
    expect([2026, 2027, 2028, 2029, 2030].map((y) => dateOf(y, "Thanksgiving"))).toEqual([
      "2026-11-26",
      "2027-11-25",
      "2028-11-23",
      "2029-11-22",
      "2030-11-28",
    ]);
  });

  it("computes all 14 holidays for 2027", () => {
    expect(holidaysIn(2027).map((h) => [h.name, h.date])).toEqual([
      ["New Year's Day", "2027-01-01"],
      ["Martin Luther King Jr. Day", "2027-01-18"],
      ["Presidents Day", "2027-02-15"],
      ["Easter", "2027-03-28"],
      ["Mother's Day", "2027-05-09"],
      ["Memorial Day", "2027-05-31"],
      ["Juneteenth", "2027-06-19"],
      ["Independence Day", "2027-07-04"],
      ["Labor Day", "2027-09-06"],
      ["Columbus / Indigenous Peoples' Day", "2027-10-11"],
      ["Halloween", "2027-10-31"],
      ["Veterans Day", "2027-11-11"],
      ["Thanksgiving", "2027-11-25"],
      ["Christmas", "2027-12-25"],
    ]);
  });

  it("puts Monday holidays on Mondays and Mother's Day on a Sunday, every year", () => {
    for (let year = 2026; year <= 2035; year++) {
      for (const name of ["Martin Luther King Jr. Day", "Presidents Day", "Memorial Day", "Labor Day", "Columbus / Indigenous Peoples' Day"]) {
        expect(weekdayOf(dateOf(year, name)), `${name} ${year}`).toBe(1);
      }
      expect(weekdayOf(dateOf(year, "Mother's Day"))).toBe(0);
      expect(weekdayOf(dateOf(year, "Easter"))).toBe(0);
      expect(weekdayOf(dateOf(year, "Thanksgiving"))).toBe(4);
    }
  });
});

describe("holiday weekends", () => {
  it("uses the weekend before a Monday holiday", () => {
    expect(holidayWeekendFor("2027-09-06")).toEqual(weekend("2027-09-03")); // Labor Day
  });

  it("uses the weekend after Thanksgiving", () => {
    expect(holidayWeekendFor("2027-11-25")).toEqual(weekend("2027-11-26"));
  });

  it("uses a Sunday holiday's own weekend", () => {
    expect(holidayWeekendFor("2027-03-28")).toEqual(weekend("2027-03-26")); // Easter
    expect(holidayWeekendFor("2027-05-09")).toEqual(weekend("2027-05-07")); // Mother's Day
  });

  it("uses the weekend containing a fixed-date holiday that falls on one", () => {
    expect(holidayWeekendFor("2027-12-25")).toEqual(weekend("2027-12-24")); // Christmas, Saturday
    expect(holidayWeekendFor("2027-10-31")).toEqual(weekend("2027-10-29")); // Halloween, Sunday
  });

  it("uses the weekend before a fixed-date holiday early in the week", () => {
    expect(holidayWeekendFor("2028-06-19")).toEqual(weekend("2028-06-16")); // Juneteenth, Monday
    expect(holidayWeekendFor("2028-10-31")).toEqual(weekend("2028-10-27")); // Halloween, Tuesday
  });

  it("uses the weekend after a fixed-date holiday late in the week", () => {
    expect(holidayWeekendFor("2029-07-04")).toEqual(weekend("2029-07-06")); // July 4th, Wednesday
    expect(holidayWeekendFor("2027-11-11")).toEqual(weekend("2027-11-12")); // Veterans Day, Thursday
  });

  it("always lands on a Friday–Sunday", () => {
    for (let year = 2026; year <= 2030; year++) {
      for (const holiday of holidaysIn(year)) {
        const { friday, sunday } = holidayWeekendFor(holiday.date);
        expect(weekdayOf(friday)).toBe(5);
        expect(weekdayOf(sunday)).toBe(0);
      }
    }
  });

  it("finds which holiday a date belongs to", () => {
    expect(holidayWeekendOf("2027-05-30")?.name).toBe("Memorial Day");
    expect(holidayWeekendOf("2027-11-27")?.name).toBe("Thanksgiving");
    expect(isHolidayWeekend("2027-05-31")).toBe(false); // Memorial Day itself is a Monday
    expect(isHolidayWeekend("2027-06-12")).toBe(false);
  });

  it("lets New Year's Day claim the previous December's weekend", () => {
    // New Year's Day 2030 is a Tuesday, so Dec 28–30, 2029 is its weekend.
    expect(holidayWeekendOf("2029-12-29")?.name).toBe("New Year's Day");
    expect(holidayWeekendOf("2029-12-29")?.date).toBe("2030-01-01");
  });
});
