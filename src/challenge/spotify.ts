import "server-only";
import { cacheLife } from "next/cache";
import {
  createSpotifyClient,
  type Playlist,
  type SpotifyClient,
  SpotifyError,
} from "@/lib/spotify";
import { PLAYLIST_ID } from "./playlist";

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
 *
 * Failures are returned instead of thrown: errors thrown inside `"use cache"`
 * lose their class and, in production, their message. They're cached for a
 * few seconds only, so Spotify isn't hammered and recovery is quick.
 */
export async function getChallengePlaylist(): Promise<PlaylistResult> {
  "use cache";
  try {
    const playlist = await getClient().getPlaylist(PLAYLIST_ID);
    cacheLife("minutes");
    return { ok: true, playlist };
  } catch (error) {
    cacheLife("seconds");
    console.error("Loading the playlist failed:", error);
    return error instanceof SpotifyError
      ? { ok: false, error: error.message, status: error.status ?? null }
      : { ok: false, error: "Unexpected error", status: null };
  }
}
