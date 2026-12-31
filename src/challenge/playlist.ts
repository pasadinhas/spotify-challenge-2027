import type { CalendarDate } from "@/lib/schedule";

/**
 * The challenge's Spotify playlist. It must be public so the app can read it
 * without anyone logging in.
 */
export const PLAYLIST_ID = "6qim84UxcltwQssoNQbw6c";

export interface YearPlaylist {
  year: number;
  id: string;
}

/** Every year's playlist, newest first. Search looks through all of them. */
export const PLAYLISTS: readonly YearPlaylist[] = [
  { year: 2027, id: PLAYLIST_ID },
  { year: 2026, id: "2N5obIisBaX9lONucqw7SN" },
  { year: 2025, id: "0E0dbVRdTkUO8sqdxGgFsU" },
  { year: 2024, id: "2fFCa8euP1YhQX3WPmEsz7" },
];

/** Late songs can still land in the first days of the next year. */
const GRACE_DAYS = 7;

/**
 * A year's playlist is archived, and won't change again, once that year
 * (plus a week for late additions) is over.
 */
export function isArchived(year: number, today: CalendarDate): boolean {
  const day = String(GRACE_DAYS + 1).padStart(2, "0");
  return today >= `${year + 1}-01-${day}`;
}
