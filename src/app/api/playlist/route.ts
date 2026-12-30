import { connection } from "next/server";
import { getChallengePlaylist } from "@/challenge/spotify";

/** GET /api/playlist: the challenge playlist and all its tracks, as JSON. */
export async function GET() {
  // Fetch at request time, not during `next build`.
  await connection();

  const result = await getChallengePlaylist();
  if (result.ok) return Response.json(result.playlist);

  // With a status, Spotify rejected the call. Without one, it's our config.
  return Response.json(
    { error: result.error },
    { status: result.status ? 502 : 500 },
  );
}
