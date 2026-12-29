import { connection } from "next/server";
import { getChallengePlaylist } from "@/challenge/spotify";
import { SpotifyError } from "@/lib/spotify";

/** GET /api/playlist: the challenge playlist and all its tracks, as JSON. */
export async function GET() {
  // Fetch at request time, not during `next build`.
  await connection();

  try {
    return Response.json(await getChallengePlaylist());
  } catch (error) {
    console.error("GET /api/playlist failed:", error);
    if (!(error instanceof SpotifyError)) {
      return Response.json({ error: "Unexpected error" }, { status: 500 });
    }
    // With a status, Spotify rejected the call. Without one, it's our config.
    return Response.json(
      { error: error.message },
      { status: error.status ? 502 : 500 },
    );
  }
}
