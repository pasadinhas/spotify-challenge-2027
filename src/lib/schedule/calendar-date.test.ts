import { describe, expect, it } from "vitest";
import {
  addDays,
  calendarDateFromDayOfYear,
  calendarDateInTimeZone,
  dayOfYear,
  daysInYear,
  parseCalendarDate,
} from "./calendar-date";

describe("parseCalendarDate", () => {
  it("parses a valid date", () => {
    expect(parseCalendarDate("2027-03-14")).toEqual({
      year: 2027,
      month: 3,
      day: 14,
    });
  });

  it.each([
    "2027-3-14",
    "14-03-2027",
    "2027-03-14T00:00",
    "",
  ])("rejects malformed %j", (value) => {
    expect(() => parseCalendarDate(value)).toThrow(/expected YYYY-MM-DD/);
  });

  it.each([
    "2027-02-29",
    "2027-13-01",
    "2027-04-31",
    "2027-00-10",
  ])("rejects non-existent %j", (value) => {
    expect(() => parseCalendarDate(value)).toThrow(/no such day/);
  });

  it("accepts February 29th in leap years", () => {
    expect(parseCalendarDate("2028-02-29").day).toBe(29);
  });
});

describe("daysInYear", () => {
  it.each([
    [2027, 365],
    [2028, 366],
    [1900, 365],
    [2000, 366],
  ])("%i has %i days", (year, days) => {
    expect(daysInYear(year)).toBe(days);
  });
});

describe("dayOfYear", () => {
  it.each([
    ["2027-01-01", 0],
    ["2027-01-02", 1],
    ["2027-03-01", 59],
    ["2027-12-31", 364],
    ["2028-12-31", 365],
  ])("%s is day %i", (date, index) => {
    expect(dayOfYear(date)).toBe(index);
  });

  it("round-trips with calendarDateFromDayOfYear for every day", () => {
    for (let i = 0; i < 365; i++) {
      expect(dayOfYear(calendarDateFromDayOfYear(2027, i))).toBe(i);
    }
  });
});

describe("calendarDateFromDayOfYear", () => {
  it("rejects indices outside the year", () => {
    expect(() => calendarDateFromDayOfYear(2027, -1)).toThrow(RangeError);
    expect(() => calendarDateFromDayOfYear(2027, 365)).toThrow(RangeError);
    expect(() => calendarDateFromDayOfYear(2027, 1.5)).toThrow(RangeError);
  });
});

describe("calendarDateInTimeZone", () => {
  // 23:30 UTC on Dec 31st 2026 is already 2027 in some places but not others.
  const instant = new Date("2026-12-31T23:30:00Z");

  it.each([
    ["Europe/Lisbon", "2026-12-31"],
    ["Europe/Madrid", "2027-01-01"],
    ["America/New_York", "2026-12-31"],
    ["Asia/Tokyo", "2027-01-01"],
  ])("in %s it is %s", (timeZone, expected) => {
    expect(calendarDateInTimeZone(instant, timeZone)).toBe(expected);
  });

  it("follows daylight saving time", () => {
    // Lisbon is UTC+1 in summer, so 23:30 UTC is already the next day.
    expect(
      calendarDateInTimeZone(new Date("2027-07-01T23:30:00Z"), "Europe/Lisbon"),
    ).toBe("2027-07-02");
  });

  it("rejects unknown time zones", () => {
    expect(() => calendarDateInTimeZone(instant, "Mars/Olympus")).toThrow(
      RangeError,
    );
  });
});

describe("addDays", () => {
  it.each([
    ["2027-03-14", 1, "2027-03-15"],
    ["2027-03-14", -1, "2027-03-13"],
    ["2027-02-28", 1, "2027-03-01"],
    ["2028-02-28", 1, "2028-02-29"],
    ["2027-12-31", 1, "2028-01-01"],
    ["2027-01-01", -1, "2026-12-31"],
    ["2027-01-01", 364, "2027-12-31"],
  ])("%s + %i = %s", (date, days, expected) => {
    expect(addDays(date, days)).toBe(expected);
  });
});
