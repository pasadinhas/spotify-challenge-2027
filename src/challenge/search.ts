import type { CalendarDate, ScheduleDay } from "@/lib/schedule";
import type { Playlist, Track } from "@/lib/spotify";
import { type Player, SPOTIFY_USERS } from "./players";
import { schedule } from "./schedule";
import {
  MAX_RESULTS,
  type SearchResponse,
  type SearchResult,
} from "./search-api";

export interface SearchablePlaylist {
  year: number;
  playlist: Playlist;
}

/** This year's days by playlist position. */
const dayAtPosition = new Map<number, ScheduleDay<Player>>(
  schedule.days.flatMap((day) =>
    day.playlistPositions.map((p) => [p, day as ScheduleDay<Player>] as const),
  ),
);

/**
 * Songs whose title or artist matches every word of `query`, ignoring case
 * and accents ("joao" finds "João").
 *
 * In this year's playlist, songs for days after `today` are left out, the
 * same as on the day page, so search can't spoil upcoming days.
 *
 * Best matches first: a title or artist starting with the query, then words
 * starting with each query word, then matches anywhere. Ties go newest year
 * first, then playlist order.
 */
export function searchPlaylists(
  query: string,
  playlists: readonly SearchablePlaylist[],
  today: CalendarDate,
): Omit<SearchResponse, "unavailable"> {
  const phrase = normalize(query).trim();
  const words = phrase.split(/\s+/).filter(Boolean);
  if (words.length === 0) return { results: [], total: 0 };

  const matches: { result: SearchResult; score: number; position: number }[] =
    [];

  for (const { year, playlist } of playlists) {
    for (const item of playlist.items) {
      const { track } = item;
      if (!track) continue;

      let date: CalendarDate | null = null;
      let player: Player | null = null;
      if (year === schedule.year) {
        const day = dayAtPosition.get(item.position);
        if (!day || day.date > today) continue;
        date = day.date;
        if (day.kind !== "free") player = day.player;
      }

      const score = scoreTrack(track, phrase, words);
      if (score === null) continue;
      matches.push({
        result: {
          year,
          track,
          // Who actually added it. This year's schedule is the fallback.
          addedBy: (item.addedBy && SPOTIFY_USERS[item.addedBy]) || player,
          date,
        },
        score,
        position: item.position,
      });
    }
  }

  matches.sort(
    (a, b) =>
      a.score - b.score ||
      b.result.year - a.result.year ||
      a.position - b.position,
  );

  return {
    results: matches.slice(0, MAX_RESULTS).map((m) => m.result),
    total: matches.length,
  };
}

/** Lower is better. `null` if some word isn't in the title or artists. */
function scoreTrack(
  track: Track,
  phrase: string,
  words: string[],
): number | null {
  const fields = [track.name, ...track.artists].map(normalize);
  const text = fields.join(" ");
  if (!words.every((w) => text.includes(w))) return null;

  if (fields.some((f) => f.startsWith(phrase))) return 0;
  const fieldWords = text.split(/[^\p{L}\p{N}]+/u);
  if (words.every((w) => fieldWords.some((fw) => fw.startsWith(w)))) return 1;
  return 2;
}

/** Lowercase, without accents. */
export function normalize(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}
