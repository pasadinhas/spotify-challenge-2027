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

/**
 * The challenge playlist. Cached for about a minute: later requests get the
 * cached copy while a fresh one is fetched in the background.
 */
export async function getChallengePlaylist(): Promise<Playlist> {
  "use cache";
  cacheLife("minutes");
  return getClient().getPlaylist(PLAYLIST_ID);
}
