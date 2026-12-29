/**
 * A calendar date in ISO 8601 format, e.g. `"2027-03-14"`.
 *
 * It has no time and no time zone, so it can't drift by a day depending on
 * where the code runs. Use {@link calendarDateInTimeZone} to find out which
 * calendar date an instant falls on for a given place.
 */
export type CalendarDate = string;

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export interface CalendarDateParts {
  year: number;
  /** 1-based: January is 1. */
  month: number;
  day: number;
}

/** Parses a `YYYY-MM-DD` string, rejecting dates that don't exist (e.g. `2027-02-29`). */
export function parseCalendarDate(value: CalendarDate): CalendarDateParts {
  const match = ISO_DATE.exec(value);
  if (!match) {
    throw new RangeError(
      `Invalid calendar date "${value}": expected YYYY-MM-DD`,
    );
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utc = new Date(Date.UTC(year, month - 1, day));

  if (
    utc.getUTCFullYear() !== year ||
    utc.getUTCMonth() !== month - 1 ||
    utc.getUTCDate() !== day
  ) {
    throw new RangeError(`Invalid calendar date "${value}": no such day`);
  }

  return { year, month, day };
}

export function formatCalendarDate({
  year,
  month,
  day,
}: CalendarDateParts): CalendarDate {
  const pad = (n: number, width: number) => String(n).padStart(width, "0");
  return `${pad(year, 4)}-${pad(month, 2)}-${pad(day, 2)}`;
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInYear(year: number): number {
  return isLeapYear(year) ? 366 : 365;
}

/** 0-based day of the year: January 1st is 0. */
export function dayOfYear(date: CalendarDate): number {
  const { year, month, day } = parseCalendarDate(date);
  return (Date.UTC(year, month - 1, day) - Date.UTC(year, 0, 1)) / MS_PER_DAY;
}

/** Inverse of {@link dayOfYear}. */
export function calendarDateFromDayOfYear(
  year: number,
  index: number,
): CalendarDate {
  if (!Number.isInteger(index) || index < 0 || index >= daysInYear(year)) {
    throw new RangeError(`Day ${index} is out of range for year ${year}`);
  }

  const utc = new Date(Date.UTC(year, 0, 1 + index));
  return formatCalendarDate({
    year: utc.getUTCFullYear(),
    month: utc.getUTCMonth() + 1,
    day: utc.getUTCDate(),
  });
}

/** The date `days` after `date` (or before, if negative). */
export function addDays(date: CalendarDate, days: number): CalendarDate {
  const { year, month, day } = parseCalendarDate(date);
  const utc = new Date(Date.UTC(year, month - 1, day + days));
  return formatCalendarDate({
    year: utc.getUTCFullYear(),
    month: utc.getUTCMonth() + 1,
    day: utc.getUTCDate(),
  });
}

/**
 * The calendar date that `instant` falls on in `timeZone`
 * (an IANA name such as `"Europe/Lisbon"`).
 */
export function calendarDateInTimeZone(
  instant: Date,
  timeZone: string,
): CalendarDate {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(instant);

  const part = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value);

  return formatCalendarDate({
    year: part("year"),
    month: part("month"),
    day: part("day"),
  });
}
