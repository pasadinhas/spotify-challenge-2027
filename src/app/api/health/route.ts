/**
 * GET /api/health: for the Docker healthcheck. Static, so checking it never
 * calls Spotify.
 */
export function GET() {
  return Response.json({ status: "ok" });
}
