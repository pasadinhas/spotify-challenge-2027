# spotify-challenge-2027

A yearly music challenge for three players: Carlos, Daniel and Miguel. Each
day, one of them adds a song to a shared Spotify playlist. A "slot machine"
picks the rules for the song: a time range (when it was released) and a rule
(e.g. "female vocals").

> **Status:** ready for 2027. The schedule, the Spotify integration and the
> day page work.

## How the challenge works

- There are 11 time ranges and 11 rules, so 121 combinations. Each player
  gets every combination exactly once: 3 × 121 = 363 days.
- Players take turns in order (Carlos, Daniel, Miguel), starting on
  January 2nd and ending on December 30th.
- January 1st and December 31st are free days: everyone adds a song of their
  choice.
- The order is a deterministic shuffle from a fixed seed, so there's no
  database. Every machine computes the same schedule.
- The day page shows today's combination and who else gets it. Earlier turns
  show their songs; later ones stay hidden as "???". Future dates can't be
  viewed.
- "Today" is decided in Lisbon time.

## Requirements

- Node.js 26 (see `.nvmrc`)
- pnpm 12 (`brew install pnpm`)
- A Spotify app from the [Spotify Developer Dashboard](https://developer.spotify.com/dashboard),
  for its client ID and secret. The app owner needs Spotify Premium.

## Getting started

1. Install dependencies:

   ```sh
   pnpm install
   ```

2. Create your env file from the example:

   ```sh
   cp .env.example .env.local
   ```

3. Fill in `SPOTIFY_CLIENT_ID` and `SPOTIFY_CLIENT_SECRET` in `.env.local`.
   You'll find them in your app's settings in the Spotify Developer Dashboard.

4. Start the dev server:

   ```sh
   pnpm dev
   ```

5. Open <http://localhost:3000>.

`.env.local` is ignored by git. Never commit real credentials.

## Environment variables

Next.js loads these from `.env.local`. None of them are exposed to the
browser.

| Variable                | Required | What it's for                                                         |
| ----------------------- | -------- | --------------------------------------------------------------------- |
| `SPOTIFY_CLIENT_ID`     | Yes      | Spotify app client ID                                                 |
| `SPOTIFY_CLIENT_SECRET` | Yes      | Spotify app client secret                                             |
| `CHALLENGE_TODAY`       | No       | Pretend today is this date (`YYYY-MM-DD`), e.g. `2027-07-01`. Development only. |

If the Spotify variables are missing, the page still works but shows no
songs, and `/api/playlist` returns an error.

## Routes

| Route                | What it shows                                                            |
| -------------------- | ------------------------------------------------------------------------ |
| `/`                  | The day page. Use `?date=2027-03-12` to view an earlier day.             |
| `/debug`             | The full schedule, with any date viewable, progress and upcoming days. Development only: 404 in production, so it can't spoil future days. |
| `/api/playlist`      | The challenge playlist and all its tracks, as JSON.                      |
| `/api/search?q=`     | Songs from every year's playlist whose title or artist matches `q`. This year's songs for days after today are left out. |
| `/api/health`        | `{"status":"ok"}`, for the Docker healthcheck.                           |

## Testing with other dates

To pretend it's a specific day, set `CHALLENGE_TODAY` in `.env.local`:

```sh
CHALLENGE_TODAY=2027-07-01
```

Remove the line to go back to the real date. Restart `pnpm dev` if it doesn't
pick up the change.

`CHALLENGE_TODAY` only works in development (`pnpm dev`) and tests.
Production builds (`pnpm build`, `pnpm start` and the Docker image) ignore it
and always use the real date in Lisbon.

## Deploying with Docker

The app runs as a single container. There's no database: the schedule is
computed in code and the playlist is cached in memory for about a minute.

1. On the server, create the env file from the example and fill in the
   Spotify credentials:

   ```sh
   cp .env.production.example .env.production
   ```

2. Build and start the container:

   ```sh
   docker compose up -d --build
   ```

3. Check it's up. The container should report `healthy`:

   ```sh
   docker compose ps
   curl http://127.0.0.1:3000/api/health
   ```

4. Point your Cloudflare Tunnel at `http://localhost:3000`.

The app only listens on `127.0.0.1`, so it isn't reachable from your network
directly, only through the tunnel. To use a different host port, set
`APP_PORT`, e.g. `APP_PORT=3100 docker compose up -d`.

To deploy a new version:

```sh
git pull && docker compose up -d --build
```

Notes:

- Build on the machine that runs it. The image is built for that machine's
  CPU (e.g. `arm64` on Apple silicon).
- The image never contains `.env*` files (see `.dockerignore`). Credentials
  are passed when the container starts.
- `CHALLENGE_TODAY` is ignored in production, so the live site always uses the real date.
- `docker compose logs -f` shows the server logs, including Spotify errors.

## Configuration

The challenge setup lives in `src/challenge/`:

| File             | What it holds                                         |
| ---------------- | ----------------------------------------------------- |
| `players.ts`     | Players, in turn order                                |
| `time-ranges.ts` | The 11 time ranges                                    |
| `rules.ts`       | The 11 rules                                          |
| `playlist.ts`    | This year's and past years' Spotify playlist IDs (must be public) |
| `schedule.ts`    | Year, seed and time zone                              |

Time ranges and rules are plain lists of names. Changing the seed, the
players, or the number or order of ranges and rules reshuffles the whole
year. Don't do that once the challenge has started. Renaming a range or rule
keeps the order and only changes its text.

A snapshot test (`src/challenge/__snapshots__/`) records the whole year, so
both reshuffles and renames make it fail. After a deliberate rename, run
`pnpm test -u` and check the diff only changes text.

Songs are matched to days by playlist position: the first three songs belong
to January 1st, the fourth to January 2nd, and so on. Songs must be added in
order.

## Project structure

```
src/
  app/                 Routes: the day page, /debug and the API
  challenge/           The 2027 setup and app logic (day view, current date)
  components/day/      Components for the day page
  components/search/   The search button and dialog
  components/ui/       shadcn/ui components
  lib/schedule/        Generic scheduling: dates, seeded shuffle, schedule
  lib/spotify/         Spotify Web API client
public/                Static assets
```

`src/lib/` has no knowledge of this year's challenge. `src/challenge/`
configures it and adds the rules specific to this app.

## Scripts

| Command           | What it does                            |
| ----------------- | --------------------------------------- |
| `pnpm dev`        | Start the dev server                    |
| `pnpm build`      | Build for production                    |
| `pnpm start`      | Serve the production build              |
| `pnpm lint`       | Check linting and formatting with Biome |
| `pnpm format`     | Fix formatting with Biome               |
| `pnpm test`       | Run the tests once with Vitest          |
| `pnpm test:watch` | Run the tests in watch mode             |
| `pnpm typecheck`  | Type-check the project with `tsc`       |

## Tech stack

- [Next.js 16](https://nextjs.org) (App Router, Turbopack) with React 19
- [TypeScript](https://www.typescriptlang.org) in strict mode
- [Tailwind CSS v4](https://tailwindcss.com), configured in `src/app/globals.css`
- [shadcn/ui](https://ui.shadcn.com) components in `src/components/ui`
  (add more with `pnpm dlx shadcn@latest add <component>`)
- [Biome](https://biomejs.dev) for linting and formatting
- [Vitest](https://vitest.dev) for tests
- [pnpm](https://pnpm.io) as the package manager

## License

[MIT](LICENSE)
