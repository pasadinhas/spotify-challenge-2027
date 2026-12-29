/**
 * Our own shapes for Spotify data: only the fields we use, in camelCase.
 * The raw API types are kept private to `client.ts`.
 */

export interface Playlist {
  id: string;
  name: string;
  description: string;
  ownerName: string;
  public: boolean;
  url: string;
  /** Changes whenever the playlist changes. Useful for cache keys. */
  snapshotId: string;
  items: PlaylistItem[];
}

export interface PlaylistItem {
  /** 0-based position in the playlist, matching the schedule's `playlistPositions`. */
  position: number;
  /** ISO 8601 timestamp, e.g. `"2027-03-14T10:36:31Z"`. */
  addedAt: string;
  /** Spotify user ID of whoever added it. Spotify doesn't return a display name here. */
  addedBy: string | null;
  /** `null` when the item is a local file, an episode, or no longer available. */
  track: Track | null;
}

export interface Track {
  id: string;
  name: string;
  artists: string[];
  album: string;
  /** As Spotify reports it: `"2002"`, `"2002-05"` or `"2002-05-14"`. */
  releaseDate: string;
  releaseYear: number | null;
  durationMs: number;
  url: string;
  imageUrl: string | null;
}
