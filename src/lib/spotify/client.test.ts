import { describe, expect, it, vi } from "vitest";
import { createSpotifyClient, SpotifyError } from "./client";

const PLAYLIST_ID = "abc123";

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function rawTrack(n: number) {
  return {
    type: "track",
    id: `track-${n}`,
    name: `Song ${n}`,
    is_local: false,
    duration_ms: 180_000 + n,
    artists: [{ name: `Artist ${n}` }, { name: "Guest" }],
    album: {
      name: `Album ${n}`,
      release_date: "1994-05-14",
      images: [{ url: `https://img/${n}` }],
    },
    external_urls: { spotify: `https://open.spotify.com/track/${n}` },
  };
}

function rawItem(n: number) {
  const track = rawTrack(n);
  return {
    added_at: `2027-01-0${(n % 9) + 1}T10:00:00Z`,
    added_by: { id: `user-${n % 3}` },
    item: track,
    track,
  };
}

const rawPlaylist = {
  id: PLAYLIST_ID,
  name: "Challenge",
  description: "One song a day",
  owner: { display_name: "Miguel" },
  public: true,
  external_urls: { spotify: "https://open.spotify.com/playlist/abc123" },
  snapshot_id: "snap-1",
};

/**
 * A fake Spotify API. Serves `itemCount` items in pages of 50 and records
 * every request so tests can assert on them.
 */
function fakeSpotify({
  itemCount = 3,
  expiresIn = 3600,
  routes = {} as Record<string, () => Response>,
} = {}) {
  let tokens = 0;
  const calls: { url: string; init?: RequestInit }[] = [];

  const fetch = vi.fn(async (input: string | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, init });
    const { pathname, searchParams } = new URL(url);

    const override = routes[pathname];
    if (override) return override();

    if (pathname === "/api/token") {
      tokens++;
      return json({ access_token: `token-${tokens}`, expires_in: expiresIn });
    }
    if (pathname === `/v1/playlists/${PLAYLIST_ID}`) return json(rawPlaylist);
    if (pathname === `/v1/playlists/${PLAYLIST_ID}/items`) {
      const offset = Number(searchParams.get("offset"));
      const limit = Number(searchParams.get("limit"));
      const end = Math.min(offset + limit, itemCount);
      const items = Array.from({ length: end - offset }, (_, i) =>
        rawItem(offset + i),
      );
      const next =
        end < itemCount
          ? `https://api.spotify.com${pathname}?limit=${limit}&offset=${end}`
          : null;
      return json({ items, next });
    }
    return json({ error: { status: 404, message: "Not found" } }, 404);
  });

  return { fetch: fetch as unknown as typeof globalThis.fetch, calls };
}

const credentials = { clientId: "id", clientSecret: "secret" };

describe("createSpotifyClient", () => {
  it("requires credentials", () => {
    expect(() =>
      createSpotifyClient({ clientId: "", clientSecret: "x" }),
    ).toThrow(SpotifyError);
  });
});

describe("getPlaylist", () => {
  it("returns the playlist in our own shape", async () => {
    const spotify = fakeSpotify({ itemCount: 1 });
    const client = createSpotifyClient({
      ...credentials,
      fetch: spotify.fetch,
    });

    expect(await client.getPlaylist(PLAYLIST_ID)).toEqual({
      id: PLAYLIST_ID,
      name: "Challenge",
      description: "One song a day",
      ownerName: "Miguel",
      public: true,
      url: "https://open.spotify.com/playlist/abc123",
      snapshotId: "snap-1",
      items: [
        {
          position: 0,
          addedAt: "2027-01-01T10:00:00Z",
          addedBy: "user-0",
          track: {
            id: "track-0",
            name: "Song 0",
            artists: ["Artist 0", "Guest"],
            album: "Album 0",
            releaseDate: "1994-05-14",
            releaseYear: 1994,
            durationMs: 180_000,
            url: "https://open.spotify.com/track/0",
            imageUrl: "https://img/0",
          },
        },
      ],
    });
  });

  it("follows pagination and numbers positions across pages", async () => {
    const spotify = fakeSpotify({ itemCount: 123 });
    const client = createSpotifyClient({
      ...credentials,
      fetch: spotify.fetch,
    });

    const { items } = await client.getPlaylist(PLAYLIST_ID);

    expect(items).toHaveLength(123);
    expect(items.map((i) => i.position)).toEqual(
      Array.from({ length: 123 }, (_, i) => i),
    );
    expect(items[122].track?.name).toBe("Song 122");
    const pages = spotify.calls.filter((c) => c.url.includes("/items"));
    expect(pages).toHaveLength(3);
  });

  it("handles an empty playlist", async () => {
    const spotify = fakeSpotify({ itemCount: 0 });
    const client = createSpotifyClient({
      ...credentials,
      fetch: spotify.fetch,
    });
    expect((await client.getPlaylist(PLAYLIST_ID)).items).toEqual([]);
  });

  it("sends the credentials as Basic auth to the token endpoint only", async () => {
    const spotify = fakeSpotify();
    const client = createSpotifyClient({
      ...credentials,
      fetch: spotify.fetch,
    });
    await client.getPlaylist(PLAYLIST_ID);

    const [tokenCall, ...apiCalls] = spotify.calls;
    const headers = tokenCall.init?.headers as Record<string, string>;
    expect(headers.Authorization).toBe(`Basic ${btoa("id:secret")}`);
    expect(String(tokenCall.init?.body)).toBe("grant_type=client_credentials");

    for (const call of apiCalls) {
      const apiHeaders = call.init?.headers as Record<string, string>;
      expect(apiHeaders.Authorization).toBe("Bearer token-1");
    }
  });

  it.each([
    ["a local file", { ...rawTrack(0), is_local: true, id: null }],
    ["an episode", { ...rawTrack(0), type: "episode" }],
    ["an unavailable track", null],
  ])("maps %s to a null track", async (_, item) => {
    const spotify = fakeSpotify({
      routes: {
        [`/v1/playlists/${PLAYLIST_ID}/items`]: () =>
          json({
            items: [{ ...rawItem(0), item, track: item }],
            next: null,
          }),
      },
    });
    const client = createSpotifyClient({
      ...credentials,
      fetch: spotify.fetch,
    });
    const { items } = await client.getPlaylist(PLAYLIST_ID);
    expect(items[0].track).toBeNull();
  });

  it("reads the release year from partial dates", async () => {
    const withDate = (release_date: string) => {
      const track = {
        ...rawTrack(0),
        album: { ...rawTrack(0).album, release_date },
      };
      return { ...rawItem(0), item: track, track };
    };
    const spotify = fakeSpotify({
      routes: {
        [`/v1/playlists/${PLAYLIST_ID}/items`]: () =>
          json({
            items: [withDate("1969"), withDate("2027-03"), withDate("")],
            next: null,
          }),
      },
    });
    const client = createSpotifyClient({
      ...credentials,
      fetch: spotify.fetch,
    });
    const { items } = await client.getPlaylist(PLAYLIST_ID);
    expect(items.map((i) => i.track?.releaseYear)).toEqual([1969, 2027, null]);
  });

  it("rejects playlist IDs that aren't plain alphanumeric", async () => {
    const spotify = fakeSpotify();
    const client = createSpotifyClient({
      ...credentials,
      fetch: spotify.fetch,
    });
    await expect(client.getPlaylist("../me")).rejects.toThrow(
      /Invalid playlist ID/,
    );
    expect(spotify.calls).toHaveLength(0);
  });
});

describe("tokens", () => {
  it("reuses the token until shortly before it expires", async () => {
    let time = 0;
    const spotify = fakeSpotify({ expiresIn: 3600 });
    const client = createSpotifyClient({
      ...credentials,
      fetch: spotify.fetch,
      now: () => time,
    });
    const tokenRequests = () =>
      spotify.calls.filter((c) => c.url.endsWith("/api/token")).length;

    await client.getPlaylist(PLAYLIST_ID);
    time = 3_500_000; // 58m20s: still more than a minute left
    await client.getPlaylist(PLAYLIST_ID);
    expect(tokenRequests()).toBe(1);

    time = 3_541_000; // under a minute left
    await client.getPlaylist(PLAYLIST_ID);
    expect(tokenRequests()).toBe(2);
  });

  it("requests one token for concurrent calls", async () => {
    const spotify = fakeSpotify();
    const client = createSpotifyClient({
      ...credentials,
      fetch: spotify.fetch,
    });

    await Promise.all([
      client.getPlaylist(PLAYLIST_ID),
      client.getPlaylist(PLAYLIST_ID),
      client.getPlaylist(PLAYLIST_ID),
    ]);

    expect(
      spotify.calls.filter((c) => c.url.endsWith("/api/token")),
    ).toHaveLength(1);
  });

  it("gets a new token and retries once when Spotify returns 401", async () => {
    let rejected = false;
    const spotify = fakeSpotify();
    const original = spotify.fetch;
    const fetch = vi.fn(async (input: string | URL, init?: RequestInit) => {
      const { pathname } = new URL(String(input));
      if (pathname === `/v1/playlists/${PLAYLIST_ID}` && !rejected) {
        rejected = true;
        return json(
          { error: { status: 401, message: "The access token expired" } },
          401,
        );
      }
      return original(input, init);
    }) as unknown as typeof globalThis.fetch;

    const client = createSpotifyClient({ ...credentials, fetch });
    await expect(client.getPlaylist(PLAYLIST_ID)).resolves.toMatchObject({
      name: "Challenge",
    });
    expect(
      spotify.calls.filter((c) => c.url.endsWith("/api/token")),
    ).toHaveLength(2);
  });

  it("does not retry a second 401", async () => {
    const spotify = fakeSpotify({
      routes: {
        [`/v1/playlists/${PLAYLIST_ID}`]: () =>
          json(
            { error: { status: 401, message: "Invalid access token" } },
            401,
          ),
      },
    });
    const client = createSpotifyClient({
      ...credentials,
      fetch: spotify.fetch,
    });
    await expect(client.getPlaylist(PLAYLIST_ID)).rejects.toMatchObject({
      status: 401,
    });
  });

  it("recovers after a failed token request", async () => {
    let failures = 1;
    const spotify = fakeSpotify();
    const original = spotify.fetch;
    const fetch = vi.fn(async (input: string | URL, init?: RequestInit) => {
      if (String(input).endsWith("/api/token") && failures > 0) {
        failures--;
        return json({ error: "server_error" }, 503);
      }
      return original(input, init);
    }) as unknown as typeof globalThis.fetch;

    const client = createSpotifyClient({ ...credentials, fetch });
    await expect(client.getPlaylist(PLAYLIST_ID)).rejects.toMatchObject({
      status: 503,
    });
    await expect(client.getPlaylist(PLAYLIST_ID)).resolves.toBeDefined();
  });
});

describe("errors", () => {
  it("reports token errors with Spotify's description, without the secret", async () => {
    const spotify = fakeSpotify({
      routes: {
        "/api/token": () =>
          json(
            {
              error: "invalid_client",
              error_description: "Invalid client secret",
            },
            400,
          ),
      },
    });
    const client = createSpotifyClient({
      ...credentials,
      fetch: spotify.fetch,
    });

    const error = await client.getPlaylist(PLAYLIST_ID).catch((e) => e);
    expect(error).toBeInstanceOf(SpotifyError);
    expect(error.status).toBe(400);
    expect(error.message).toBe(
      "Spotify token request failed: 400 Invalid client secret",
    );
    expect(error.message).not.toContain(btoa("id:secret"));
  });

  it("reports API errors with the path and Spotify's message", async () => {
    const spotify = fakeSpotify({
      routes: {
        [`/v1/playlists/${PLAYLIST_ID}`]: () =>
          json({ error: { status: 404, message: "Resource not found" } }, 404),
      },
    });
    const client = createSpotifyClient({
      ...credentials,
      fetch: spotify.fetch,
    });

    await expect(client.getPlaylist(PLAYLIST_ID)).rejects.toThrow(
      `Spotify request /v1/playlists/${PLAYLIST_ID} failed: 404 Resource not found`,
    );
  });

  it("copes with error bodies that aren't JSON", async () => {
    const spotify = fakeSpotify({
      routes: {
        [`/v1/playlists/${PLAYLIST_ID}`]: () =>
          new Response("<html>Bad gateway</html>", { status: 502 }),
      },
    });
    const client = createSpotifyClient({
      ...credentials,
      fetch: spotify.fetch,
    });

    await expect(client.getPlaylist(PLAYLIST_ID)).rejects.toThrow(
      /failed: 502$/,
    );
  });
});
