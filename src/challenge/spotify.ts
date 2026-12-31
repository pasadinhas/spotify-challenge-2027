import "server-only";
import { cacheLife } from "next/cache";
import { type CalendarDate, parseCalendarDate } from "@/lib/schedule";
import {
  createSpotifyClient,
  type Playlist,
  type SpotifyClient,
  SpotifyError,
} from "@/lib/spotify";
import { isArchived, PLAYLIST_ID, PLAYLISTS } from "./playlist";
import type { SearchablePlaylist } from "./search";

let client: SpotifyClient | undefined;

/** Created on first use, so a missing env var fails the request, not the build. */
function getClient(): SpotifyClient {
  if (!client) {
    const clientId = process.env.SPOTIFY_CLIENT_ID;
    const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;
    if (!clientId || !clientSecret) {
      throw new SpotifyError(
        "SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET must be set (see .env.example)",
      );
    }
    client = createSpotifyClient({ clientId, clientSecret });
  }
  return client;
}

export type PlaylistResult =
  | { ok: true; playlist: Playlist }
  | {
      ok: false;
      /** Safe to show: never contains credentials. */
      error: string;
      /** HTTP status from Spotify, or `null` if the problem is on our side. */
      status: number | null;
    };

/**
 * The challenge playlist. Cached for about a minute: later requests get the
 * cached copy while a fresh one is fetched in the background.
 */
export function getChallengePlaylist(): Promise<PlaylistResult> {
  return getPlaylist(PLAYLIST_ID, false);
}

/**
 * A playlist by ID. `archived` playlists never change, so they're cached for
 * as long as Next.js allows (the `max` profile). Others are cached for about
 * a minute. `archived` is part of the cache key: when a year gets archived,
 * the next call fetches it once more and keeps that copy.
 *
 * Failures are returned instead of thrown: errors thrown inside `"use cache"`
 * lose their class and, in production, their message. They're cached for a
 * few seconds only, so Spotify isn't hammered and recovery is quick.
 */
export async function getPlaylist(
  playlistId: string,
  archived: boolean,
): Promise<PlaylistResult> {
  "use cache";
  try {
    const playlist = await getClient().getPlaylist(playlistId);
    if (archived) cacheLife("max");
    else cacheLife("minutes");
    return { ok: true, playlist };
  } catch (error) {
    cacheLife("seconds");
    console.error(`Loading playlist ${playlistId} failed:`, error);
    return error instanceof SpotifyError
      ? { ok: false, error: error.message, status: error.status ?? null }
      : { ok: false, error: "Unexpected error", status: null };
  }
}

/**
 * Every year's playlist that loaded, for search. Years after `today`'s are
 * skipped. The ones that failed are listed in `unavailable`.
 */
export async function getSearchablePlaylists(today: CalendarDate): Promise<{
  playlists: SearchablePlaylist[];
  unavailable: number[];
}> {
  const todayYear = parseCalendarDate(today).year;
  const years = PLAYLISTS.filter(({ year }) => year <= todayYear);
  const results = await Promise.all(
    years.map(({ year, id }) => getPlaylist(id, isArchived(year, today))),
  );

  const playlists: SearchablePlaylist[] = [];
  const unavailable: number[] = [];
  results.forEach((result, i) => {
    const { year } = years[i];
    if (result.ok) playlists.push({ year, playlist: result.playlist });
    else unavailable.push(year);
  });
  return { playlists, unavailable };
}
