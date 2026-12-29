import type { Playlist, PlaylistItem, Track } from "./types";

const TOKEN_URL = "https://accounts.spotify.com/api/token";
const API_URL = "https://api.spotify.com/v1";
/** Spotify's maximum page size for playlist items. */
const PAGE_SIZE = 50;
/** Renew the token this long before Spotify says it expires. */
const TOKEN_EXPIRY_MARGIN_MS = 60_000;

export interface SpotifyClientOptions {
  clientId: string;
  clientSecret: string;
  /** Injectable for tests. Defaults to the global `fetch`. */
  fetch?: typeof fetch;
  /** Injectable for tests. Defaults to `Date.now`. */
  now?: () => number;
}

export interface SpotifyClient {
  getPlaylist(playlistId: string): Promise<Playlist>;
}

/** A failed call to Spotify. The message never includes credentials or tokens. */
export class SpotifyError extends Error {
  /** HTTP status from Spotify, if it responded. */
  readonly status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = "SpotifyError";
    this.status = status;
  }
}

/**
 * Spotify Web API client using the client credentials flow: the app
 * authenticates as itself, with no user login. That's enough to read
 * public playlists.
 *
 * Keep it on the server. It holds the client secret.
 */
export function createSpotifyClient({
  clientId,
  clientSecret,
  fetch: fetchImpl = fetch,
  now = Date.now,
}: SpotifyClientOptions): SpotifyClient {
  if (!clientId || !clientSecret) {
    throw new SpotifyError("Spotify client ID and secret are required");
  }

  let token: { value: string; expiresAt: number } | undefined;
  // Shared by concurrent callers, so a cold start requests one token, not many.
  let pendingToken: Promise<string> | undefined;

  async function requestToken(): Promise<string> {
    const response = await fetchImpl(TOKEN_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Authorization: `Basic ${btoa(`${clientId}:${clientSecret}`)}`,
      },
      body: new URLSearchParams({ grant_type: "client_credentials" }),
      cache: "no-store",
    });

    if (!response.ok) {
      throw new SpotifyError(
        `Spotify token request failed: ${await describeError(response)}`,
        response.status,
      );
    }

    const body = (await response.json()) as RawToken;
    token = {
      value: body.access_token,
      expiresAt: now() + body.expires_in * 1000 - TOKEN_EXPIRY_MARGIN_MS,
    };
    return token.value;
  }

  function getToken(): Promise<string> {
    if (token && now() < token.expiresAt) return Promise.resolve(token.value);
    pendingToken ??= requestToken().finally(() => {
      pendingToken = undefined;
    });
    return pendingToken;
  }

  /** GET an API URL. Retries once with a new token if Spotify rejects the current one. */
  async function get<T>(url: string): Promise<T> {
    for (let attempt = 0; ; attempt++) {
      const response = await fetchImpl(url, {
        headers: { Authorization: `Bearer ${await getToken()}` },
        cache: "no-store",
      });

      if (response.status === 401 && attempt === 0) {
        token = undefined;
        continue;
      }
      if (!response.ok) {
        throw new SpotifyError(
          `Spotify request ${new URL(url).pathname} failed: ${await describeError(response)}`,
          response.status,
        );
      }
      return (await response.json()) as T;
    }
  }

  return {
    async getPlaylist(playlistId) {
      if (!/^[A-Za-z0-9]+$/.test(playlistId)) {
        throw new SpotifyError(`Invalid playlist ID "${playlistId}"`);
      }
      const id = encodeURIComponent(playlistId);

      const playlist = await get<RawPlaylist>(
        `${API_URL}/playlists/${id}?fields=id,name,description,owner(display_name),public,external_urls,snapshot_id`,
      );

      const rawItems: RawPlaylistItem[] = [];
      let next: string | null =
        `${API_URL}/playlists/${id}/items?limit=${PAGE_SIZE}&offset=0`;
      while (next) {
        const page: RawPage<RawPlaylistItem> = await get(next);
        rawItems.push(...page.items);
        next = page.next;
      }

      return {
        id: playlist.id,
        name: playlist.name,
        description: playlist.description ?? "",
        ownerName: playlist.owner?.display_name ?? "",
        public: playlist.public ?? false,
        url: playlist.external_urls.spotify,
        snapshotId: playlist.snapshot_id,
        items: rawItems.map(toPlaylistItem),
      };
    },
  };
}

function toPlaylistItem(raw: RawPlaylistItem, position: number): PlaylistItem {
  return {
    position,
    addedAt: raw.added_at,
    addedBy: raw.added_by?.id ?? null,
    track: toTrack(raw.item ?? raw.track ?? null),
  };
}

function toTrack(raw: RawTrack | null): Track | null {
  if (!raw || raw.type !== "track" || raw.is_local || !raw.id) return null;

  const year = Number.parseInt(raw.album.release_date, 10);
  return {
    id: raw.id,
    name: raw.name,
    artists: raw.artists.map((a) => a.name),
    album: raw.album.name,
    releaseDate: raw.album.release_date,
    releaseYear: Number.isNaN(year) ? null : year,
    durationMs: raw.duration_ms,
    url: raw.external_urls.spotify,
    imageUrl: raw.album.images[0]?.url ?? null,
  };
}

/** Status plus Spotify's own error message, without echoing request details. */
async function describeError(response: Response): Promise<string> {
  let detail = "";
  try {
    const body = (await response.json()) as RawError;
    detail =
      typeof body.error === "string"
        ? (body.error_description ?? body.error)
        : (body.error?.message ?? "");
  } catch {
    // Not JSON. The status is enough.
  }
  return detail ? `${response.status} ${detail}` : `${response.status}`;
}

// Raw Spotify API shapes: only the fields we read.

interface RawToken {
  access_token: string;
  expires_in: number;
}

interface RawError {
  /** Token endpoint: a string code. API endpoints: an object. */
  error?: string | { status: number; message: string };
  error_description?: string;
}

interface RawPage<T> {
  items: T[];
  next: string | null;
}

interface RawPlaylist {
  id: string;
  name: string;
  description: string | null;
  owner?: { display_name: string | null };
  public: boolean | null;
  external_urls: { spotify: string };
  snapshot_id: string;
}

interface RawPlaylistItem {
  added_at: string;
  added_by: { id: string } | null;
  /** Current field name. */
  item?: RawTrack | null;
  /** Older name for `item`. Spotify still sends both. */
  track?: RawTrack | null;
}

interface RawTrack {
  type: string;
  id: string | null;
  name: string;
  is_local: boolean;
  duration_ms: number;
  artists: { name: string }[];
  album: {
    name: string;
    release_date: string;
    images: { url: string }[];
  };
  external_urls: { spotify: string };
}
