import {
  type CalendarDate,
  calendarDateFromDayOfYear,
  dayOfYear,
  daysInYear,
  parseCalendarDate,
} from "./calendar-date";
import { createRandom, shuffle } from "./random";

/** A range of release years, both ends inclusive. `null` means open-ended. */
export interface TimeRange {
  id: string;
  label: string;
  from: number | null;
  to: number | null;
}

export interface Rule {
  id: string;
  name: string;
  description: string;
}

/** What the slot machine lands on: one time range and one rule. */
export interface Combination {
  range: TimeRange;
  rule: Rule;
}

export interface ScheduleConfig<P extends string> {
  year: number;
  seed: number;
  /** Turn order. The first player goes on January 2nd. */
  players: readonly P[];
  ranges: readonly TimeRange[];
  rules: readonly Rule[];
}

interface BaseDay {
  date: CalendarDate;
  /** 0-based: January 1st is 0. */
  dayOfYear: number;
  /** 0-based positions in the playlist of the songs added on this day. */
  playlistPositions: readonly number[];
}

/** January 1st and December 31st: every player adds a song of their choice. */
export interface FreeDay<P extends string> extends BaseDay {
  kind: "free";
  players: readonly P[];
}

/** Every other day: one player adds a song matching the combination. */
export interface ChallengeDay<P extends string> extends BaseDay, Combination {
  kind: "challenge";
  player: P;
  /** 1-based count of this player's turns so far, including this one. */
  turn: number;
}

export type ScheduleDay<P extends string> = FreeDay<P> | ChallengeDay<P>;

export function isChallengeDay<P extends string>(
  day: ScheduleDay<P>,
): day is ChallengeDay<P> {
  return day.kind === "challenge";
}

export interface PlayerProgress<P extends string> {
  player: P;
  /** Turns up to and including the given date. */
  played: number;
  remaining: number;
}

export interface Schedule<P extends string> {
  year: number;
  seed: number;
  players: readonly P[];
  /** January 1st of the schedule's year. */
  firstDate: CalendarDate;
  /** December 31st of the schedule's year. */
  lastDate: CalendarDate;
  /** Number of challenge days each player gets: one per combination. */
  turnsPerPlayer: number;
  /** One entry per day of the year, in date order. */
  days: readonly ScheduleDay<P>[];
  /** Total number of songs in the playlist at the end of the year. */
  playlistLength: number;
  /** The day for `date`, or `undefined` if it falls outside the schedule's year. */
  on(date: CalendarDate): ScheduleDay<P> | undefined;
  /** Up to `count` days after `date`, not including it. */
  after(date: CalendarDate, count: number): ScheduleDay<P>[];
  /** The days with the same range and rule, one per player, in date order. */
  withCombination(combination: Combination): ChallengeDay<P>[];
  /** Turns played and remaining for each player, as of the end of `date`. */
  progress(date: CalendarDate): PlayerProgress<P>[];
}

/**
 * Builds the schedule for a year.
 *
 * Each player gets every combination of range and rule exactly once, in an
 * order shuffled from `seed`. Players take turns in the order given, from
 * January 2nd to December 30th. January 1st and December 31st are free days.
 *
 * The result depends only on the config, so every machine computes the same
 * schedule. Renaming rules or ranges keeps the schedule; adding, removing or
 * reordering them, or changing the players, produces a different one.
 */
export function createSchedule<P extends string>(
  config: ScheduleConfig<P>,
): Schedule<P> {
  validateConfig(config);
  const { year, seed, players, ranges, rules } = config;

  const combinations: Combination[] = ranges.flatMap((range) =>
    rules.map((rule) => ({ range, rule })),
  );

  const random = createRandom(seed);
  const turns = players.map((player) => ({
    player,
    combinations: shuffle(combinations, random),
  }));

  const totalDays = daysInYear(year);
  const days: ScheduleDay<P>[] = [];
  let nextPosition = 0;
  const takePositions = (count: number) =>
    Array.from({ length: count }, () => nextPosition++);

  for (let index = 0; index < totalDays; index++) {
    const date = calendarDateFromDayOfYear(year, index);
    const isFreeDay = index === 0 || index === totalDays - 1;

    if (isFreeDay) {
      days.push({
        kind: "free",
        date,
        dayOfYear: index,
        players,
        playlistPositions: takePositions(players.length),
      });
      continue;
    }

    const turn = index - 1;
    const { player, combinations: playerCombinations } =
      turns[turn % players.length];
    const playerTurn = Math.floor(turn / players.length);

    days.push({
      kind: "challenge",
      date,
      dayOfYear: index,
      player,
      turn: playerTurn + 1,
      ...playerCombinations[playerTurn],
      playlistPositions: takePositions(1),
    });
  }

  return {
    year,
    seed,
    players,
    firstDate: days[0].date,
    lastDate: days[totalDays - 1].date,
    turnsPerPlayer: combinations.length,
    days,
    playlistLength: nextPosition,
    on(date) {
      return parseCalendarDate(date).year === year
        ? days[dayOfYear(date)]
        : undefined;
    },
    after(date, count) {
      const start = indexAfter(date);
      return days.slice(start, start + Math.max(0, count));
    },
    withCombination({ range, rule }) {
      return days.filter(
        (day): day is ChallengeDay<P> =>
          isChallengeDay(day) &&
          day.range.id === range.id &&
          day.rule.id === rule.id,
      );
    },
    progress(date) {
      const played = days.slice(0, indexAfter(date)).filter(isChallengeDay);
      return players.map((player) => {
        const count = played.filter((day) => day.player === player).length;
        return {
          player,
          played: count,
          remaining: combinations.length - count,
        };
      });
    },
  };

  /** Index of the first day after `date`, clamped to the year. */
  function indexAfter(date: CalendarDate): number {
    const dateYear = parseCalendarDate(date).year;
    if (dateYear < year) return 0;
    if (dateYear > year) return totalDays;
    return dayOfYear(date) + 1;
  }
}

function validateConfig<P extends string>({
  year,
  players,
  ranges,
  rules,
}: ScheduleConfig<P>): void {
  if (!Number.isInteger(year)) {
    throw new RangeError(`Year must be an integer, got ${year}`);
  }

  assertNonEmptyAndUnique("players", players);
  assertNonEmptyAndUnique(
    "ranges",
    ranges.map((r) => r.id),
  );
  assertNonEmptyAndUnique(
    "rules",
    rules.map((r) => r.id),
  );

  const challengeDays = daysInYear(year) - 2;
  const turns = players.length * ranges.length * rules.length;
  if (turns !== challengeDays) {
    throw new RangeError(
      `${players.length} players × ${ranges.length} ranges × ${rules.length} rules = ${turns} turns, ` +
        `but ${year} has ${challengeDays} days between January 1st and December 31st`,
    );
  }
}

function assertNonEmptyAndUnique(name: string, ids: readonly string[]): void {
  if (ids.length === 0) {
    throw new RangeError(`At least one entry is required in ${name}`);
  }
  const duplicate = ids.find((id, i) => ids.indexOf(id) !== i);
  if (duplicate !== undefined) {
    throw new RangeError(`Duplicate entry "${duplicate}" in ${name}`);
  }
}
