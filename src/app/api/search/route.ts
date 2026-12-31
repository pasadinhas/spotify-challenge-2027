import { connection, type NextRequest } from "next/server";
import { currentDate } from "@/challenge/schedule";
import { searchPlaylists } from "@/challenge/search";
import {
  MAX_QUERY_LENGTH,
  MIN_QUERY_LENGTH,
  type SearchResponse,
} from "@/challenge/search-api";
import { getSearchablePlaylists } from "@/challenge/spotify";

/**
 * GET /api/search?q=...: songs from every year's playlist whose title or
 * artist matches `q`. See `searchPlaylists` for matching and ordering.
 */
export async function GET(request: NextRequest) {
  // "Today" decides which of this year's songs are visible.
  await connection();

  const query = (request.nextUrl.searchParams.get("q") ?? "").trim();
  if (query.length < MIN_QUERY_LENGTH || query.length > MAX_QUERY_LENGTH) {
    return Response.json(
      {
        error: `q must be ${MIN_QUERY_LENGTH} to ${MAX_QUERY_LENGTH} characters`,
      },
      { status: 400 },
    );
  }

  const today = currentDate();
  const { playlists, unavailable } = await getSearchablePlaylists(today);
  if (playlists.length === 0 && unavailable.length > 0) {
    return Response.json(
      { error: "Couldn't load any playlist" },
      { status: 502 },
    );
  }

  const body: SearchResponse = {
    ...searchPlaylists(query, playlists, today),
    unavailable,
  };
  // This year's results change when a song is added, so only briefly.
  return Response.json(body, {
    headers: { "Cache-Control": "private, max-age=60" },
  });
}
