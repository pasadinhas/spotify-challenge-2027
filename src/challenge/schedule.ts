import { calendarDateInTimeZone, createSchedule } from "@/lib/schedule";
import { PLAYERS, type Player } from "./players";
import { RULES } from "./rules";
import { TIME_RANGES } from "./time-ranges";

/** Time zone used to decide which day it is. */
export const TIME_ZONE = "Europe/Lisbon";

/**
 * Changing the seed reshuffles the whole year.
 * Don't change it once the challenge has started.
 */
export const SEED = 2027;

export const schedule = createSchedule<Player>({
  year: 2027,
  seed: SEED,
  players: PLAYERS,
  ranges: TIME_RANGES,
  rules: RULES,
});

/** Today's day in Lisbon, or `undefined` outside 2027. */
export function today(now: Date = new Date()) {
  return schedule.on(calendarDateInTimeZone(now, TIME_ZONE));
}
