import {
  addDays,
  type CalendarDate,
  type ChallengeDay,
  parseCalendarDate,
  type ScheduleDay,
} from "@/lib/schedule";
import type { Playlist, Track } from "@/lib/spotify";
import type { Player } from "./players";
import { schedule } from "./schedule";

/** What the slot machine shows. */
export interface Slots {
  range: string;
  rule: string;
}

interface VisibleCard {
  date: CalendarDate;
  isToday: boolean;
  /** The card for the day being viewed. */
  isSelected: boolean;
  /** The song at this card's playlist position, or `null` if not added yet. */
  track: Track | null;
}

/** A turn on or before today: who, when and what they added. */
export interface TurnCard extends VisibleCard {
  kind: "turn";
  player: Player;
}

/** One of the songs on a free day. Spotify doesn't say who added which. */
export interface FreeCard extends VisibleCard {
  kind: "free";
}

/** A turn after today. Who and when stay secret. */
export interface HiddenCard {
  kind: "hidden";
}

export type DayCard = TurnCard | FreeCard | HiddenCard;

export type DayView =
  | {
      kind: "not-started";
      /** January 1st, when the challenge starts. */
      startsOn: CalendarDate;
    }
  | {
      kind: "day";
      day: ScheduleDay<Player>;
      /** Today, capped to December 31st once the year is over. */
      today: CalendarDate;
      /** Why the requested date couldn't be shown, if it was rejected. */
      error: string | null;
      /** Dates for the previous/next buttons, or `null` at the edges. */
      previous: CalendarDate | null;
      next: CalendarDate | null;
      slots: Slots;
      cards: DayCard[];
      /**
       * The day is in the past, or its song is already in the playlist: the
       * slot machine shows its result and the songs show, without spinning.
       * Otherwise both wait until the slot machine is spun, so nothing
       * spoils it.
       */
      revealed: boolean;
    };

export const FREE_DAY_SLOTS: Slots = {
  range: "Free day",
  rule: "Any song you like",
};

/**
 * Everything the day page shows.
 *
 * `requested` is untrusted (e.g. a `?date=` query parameter). Dates after
 * `today` are refused, so nobody can see upcoming combinations early.
 * Songs come from `playlist`, matched by position; pass `undefined` if it
 * couldn't be loaded and the cards will show no songs.
 */
export function getDayView(
  requested: string | undefined,
  today: CalendarDate,
  playlist: Playlist | undefined,
): DayView {
  const todayYear = parseCalendarDate(today).year;
  if (todayYear < schedule.year) {
    return { kind: "not-started", startsOn: schedule.firstDate };
  }
  const lastVisible = todayYear > schedule.year ? schedule.lastDate : today;

  const { date, error } = resolveDate(requested, lastVisible);
  const day = schedule.on(date) as ScheduleDay<Player>;
  const trackAt = (positions: readonly number[]) =>
    positions.map((p) => playlist?.items[p]?.track ?? null);

  const visible = (d: ScheduleDay<Player>) => ({
    date: d.date,
    isToday: d.date === today,
    isSelected: d.date === date,
  });

  const cards: DayCard[] =
    day.kind === "free"
      ? trackAt(day.playlistPositions).map((track) => ({
          kind: "free",
          ...visible(day),
          track,
        }))
      : schedule.withCombination(day).map((d): DayCard => turnCard(d));

  function turnCard(d: ChallengeDay<Player>): DayCard {
    if (d.date > lastVisible) return { kind: "hidden" };
    return {
      kind: "turn",
      player: d.player,
      ...visible(d),
      track: trackAt(d.playlistPositions)[0],
    };
  }

  // On free days any of the three songs counts.
  const songAdded = cards.some(
    (card) => card.kind !== "hidden" && card.isSelected && card.track !== null,
  );

  return {
    kind: "day",
    day,
    today: lastVisible,
    error,
    previous: date > schedule.firstDate ? addDays(date, -1) : null,
    next: date < lastVisible ? addDays(date, 1) : null,
    slots:
      day.kind === "free"
        ? FREE_DAY_SLOTS
        : { range: day.range, rule: day.rule },
    cards,
    revealed: date < today || songAdded,
  };
}

function resolveDate(
  requested: string | undefined,
  lastVisible: CalendarDate,
): { date: CalendarDate; error: string | null } {
  if (requested === undefined) return { date: lastVisible, error: null };

  try {
    if (parseCalendarDate(requested).year !== schedule.year) {
      return {
        date: lastVisible,
        error: `${requested} is outside ${schedule.year}`,
      };
    }
  } catch (e) {
    return { date: lastVisible, error: (e as Error).message };
  }

  if (requested > lastVisible) {
    return { date: lastVisible, error: `${requested} hasn't happened yet` };
  }
  return { date: requested, error: null };
}
