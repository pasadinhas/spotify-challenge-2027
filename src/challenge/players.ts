/** Turn order: Carlos goes on January 2nd, Daniel on the 3rd, Miguel on the 4th, and so on. */
export const PLAYERS = ["Carlos", "Daniel", "Miguel"] as const;

export type Player = (typeof PLAYERS)[number];

/**
 * Each player's Spotify user ID, as playlists report who added a song.
 * The same accounts were used every year.
 */
export const SPOTIFY_USERS: Readonly<Record<string, Player>> = {
  bukjir: "Carlos",
  "1167349358": "Daniel",
  "1173496040": "Miguel",
};
