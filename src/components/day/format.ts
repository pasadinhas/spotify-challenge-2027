import { type CalendarDate, parseCalendarDate } from "@/lib/schedule";

function format(date: CalendarDate, options: Intl.DateTimeFormatOptions) {
  const { year, month, day } = parseCalendarDate(date);
  // Format in UTC so the server's time zone can't shift the day.
  return new Intl.DateTimeFormat("en-GB", {
    ...options,
    timeZone: "UTC",
  }).format(Date.UTC(year, month - 1, day));
}

/** "12 March 2027" */
export function formatFullDate(date: CalendarDate): string {
  return format(date, { day: "numeric", month: "long", year: "numeric" });
}

/** "4 February" */
export function formatDayMonth(date: CalendarDate): string {
  return format(date, { day: "numeric", month: "long" });
}
