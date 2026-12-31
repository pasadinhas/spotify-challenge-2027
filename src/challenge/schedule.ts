import {
  type CalendarDate,
  calendarDateInTimeZone,
  createSchedule,
  parseCalendarDate,
  type ScheduleDay,
} from "@/lib/schedule";
import { PLAYERS, type Player } from "./players";
import { RULES } from "./rules";
import { TIME_RANGES } from "./time-ranges";

/** Time zone used to decide which day it is. */
export const TIME_ZONE = "Europe/Lisbon";

/**
 * Changing the seed reshuffles the whole year.
 * Don't change it once the challenge has started.
 */
export const SEED = 386038188;

export const schedule = createSchedule<Player>({
  year: 2027,
  seed: SEED,
  players: PLAYERS,
  ranges: TIME_RANGES,
  rules: RULES,
});

/**
 * Today's date for the challenge: the date in Lisbon.
 *
 * For testing, set `CHALLENGE_TODAY=YYYY-MM-DD` in `.env.local` to pretend
 * it's that day instead. Production builds ignore it, so the live site always
 * uses the real date.
 */
export function currentDate(now: Date = new Date()): CalendarDate {
  const override = process.env.CHALLENGE_TODAY;
  if (override && process.env.NODE_ENV !== "production") {
    try {
      parseCalendarDate(override);
    } catch (e) {
      throw new RangeError(`CHALLENGE_TODAY: ${(e as Error).message}`);
    }
    return override;
  }

  return calendarDateInTimeZone(now, TIME_ZONE);
}

/** Today's day in the schedule, or `undefined` outside 2027. */
export function today(now: Date = new Date()) {
  return schedule.on(currentDate(now));
}

export interface ResolvedDay {
  day: ScheduleDay<Player>;
  /** Why `requested` couldn't be used, if it was given but rejected. */
  error?: string;
}

/**
 * The day to show for an optional, untrusted date (e.g. a `?date=` query
 * parameter). Falls back to today in Lisbon, or to January 1st outside 2027.
 */
export function resolveDay(
  requested: string | undefined,
  now: Date = new Date(),
): ResolvedDay {
  const fallback = today(now) ?? schedule.days[0];
  if (requested === undefined) return { day: fallback };

  let day: ScheduleDay<Player> | undefined;
  try {
    day = schedule.on(requested);
  } catch (e) {
    return { day: fallback, error: (e as Error).message };
  }

  return day
    ? { day }
    : { day: fallback, error: `${requested} is outside ${schedule.year}` };
}
