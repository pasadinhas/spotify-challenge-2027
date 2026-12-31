/**
 * What `/api/search` accepts and returns. Kept apart from `search.ts` so the
 * browser can import it without pulling in the schedule, which would reveal
 * upcoming days.
 */
import type { CalendarDate } from "@/lib/schedule";
import type { Track } from "@/lib/spotify";
import type { Player } from "./players";

export const MIN_QUERY_LENGTH = 2;
export const MAX_QUERY_LENGTH = 100;
export const MAX_RESULTS = 50;

export interface SearchResult {
  /** The challenge year whose playlist has the song. */
  year: number;
  track: Track;
  /** Who added the song, or `null` if Spotify doesn't say or it's someone else. */
  addedBy: Player | null;
  /** This year only: the day the song belongs to. */
  date: CalendarDate | null;
}

export interface SearchResponse {
  results: SearchResult[];
  /** Matches before `MAX_RESULTS` was applied. */
  total: number;
  /** Years whose playlist couldn't be loaded, so weren't searched. */
  unavailable: number[];
}
