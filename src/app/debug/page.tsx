import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import type { Player } from "@/challenge/players";
import { resolveDay, schedule, today } from "@/challenge/schedule";
import { buttonVariants } from "@/components/ui/button";
import {
  addDays,
  type CalendarDate,
  type ChallengeDay,
  parseCalendarDate,
  type ScheduleDay,
} from "@/lib/schedule";

const FIRST_DAY = schedule.firstDate;
const LAST_DAY = schedule.lastDate;

export default function Page(props: PageProps<"/debug">) {
  // Shows the whole year, future combinations included, so it would spoil
  // the challenge on the live site. Development only.
  if (process.env.NODE_ENV === "production") notFound();

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-8 p-6 font-mono text-sm">
      <header className="flex flex-col gap-1">
        <h1 className="text-xl font-bold">Spotify Challenge 2027 · debug</h1>
        <p className="text-muted-foreground">
          Seed {schedule.seed} · {schedule.days.length} days ·{" "}
          {schedule.playlistLength} songs in the playlist
        </p>
      </header>
      <Suspense fallback={<p>Loading…</p>}>
        <Debug searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

async function Debug({
  searchParams,
}: Pick<PageProps<"/debug">, "searchParams">) {
  const { date: requested } = await searchParams;
  // Render on every request, so "today" is the real current date.
  await connection();
  const realToday = today()?.date;
  const { day, error } = resolveDay(
    Array.isArray(requested) ? requested[0] : requested,
  );
  const date = day.date;

  return (
    <>
      <DateControls date={date} realToday={realToday} />
      {error && (
        <p className="text-destructive">
          {error}. Showing {date}.
        </p>
      )}
      <DayDetails day={day} />
      {day.kind === "challenge" && <SameCombination day={day} />}
      <Progress date={date} />
      <Upcoming date={date} />
      <FullYear date={date} />
    </>
  );
}

function DateControls({
  date,
  realToday,
}: {
  date: CalendarDate;
  realToday: CalendarDate | undefined;
}) {
  const link = buttonVariants({ variant: "outline", size: "sm" });
  const disabled = "pointer-events-none opacity-50";

  return (
    <section className="flex flex-wrap items-center gap-2">
      <Link
        href={`/debug?date=${addDays(date, -1)}`}
        className={`${link} ${date === FIRST_DAY ? disabled : ""}`}
        aria-disabled={date === FIRST_DAY}
      >
        ← Previous
      </Link>
      <form method="get" className="flex items-center gap-2">
        <input
          type="date"
          name="date"
          defaultValue={date}
          min={FIRST_DAY}
          max={LAST_DAY}
          className="h-8 rounded-md border px-2"
        />
        <button type="submit" className={link}>
          Go
        </button>
      </form>
      <Link
        href={`/debug?date=${addDays(date, 1)}`}
        className={`${link} ${date === LAST_DAY ? disabled : ""}`}
        aria-disabled={date === LAST_DAY}
      >
        Next →
      </Link>
      <Link href="/debug" className={link}>
        Today
      </Link>
      <span className="text-muted-foreground">
        Today (for the challenge): {realToday ?? "not in 2027"}
      </span>
    </section>
  );
}

function DayDetails({ day }: { day: ScheduleDay<Player> }) {
  return (
    <section className="flex flex-col gap-2 rounded-lg border p-4">
      <h2 className="text-lg font-bold">{formatDate(day.date)}</h2>
      {day.kind === "free" ? (
        <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1">
          <dt>Type</dt>
          <dd>Free day: everyone adds a song of their choice</dd>
          <dt>Players</dt>
          <dd>{day.players.join(", ")}</dd>
          <dt>Playlist</dt>
          <dd>{formatPositions(day.playlistPositions)}</dd>
        </dl>
      ) : (
        <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1">
          <dt>Player</dt>
          <dd>
            {day.player} (turn {day.turn} of {schedule.turnsPerPlayer})
          </dd>
          <dt>Time range</dt>
          <dd>{day.range}</dd>
          <dt>Rule</dt>
          <dd>{day.rule}</dd>
          <dt>Playlist</dt>
          <dd>{formatPositions(day.playlistPositions)}</dd>
        </dl>
      )}
    </section>
  );
}

function SameCombination({ day }: { day: ChallengeDay<Player> }) {
  const days = schedule.withCombination(day);

  return (
    <section className="flex flex-col gap-2">
      <h2 className="font-bold">Same combination for every player</h2>
      <Table
        head={["Date", "Player", "Status"]}
        rows={days.map((d) => ({
          key: d.date,
          highlight: d.date === day.date,
          cells: [
            <DateLink key="date" date={d.date} />,
            d.player,
            d.dayOfYear < day.dayOfYear
              ? "Already played"
              : d.dayOfYear === day.dayOfYear
                ? "This day"
                : "Later",
          ],
        }))}
      />
    </section>
  );
}

function Progress({ date }: { date: CalendarDate }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="font-bold">Progress up to this day</h2>
      <Table
        head={["Player", "Turns played", "Turns left"]}
        rows={schedule.progress(date).map((p) => ({
          key: p.player,
          cells: [p.player, p.played, p.remaining],
        }))}
      />
    </section>
  );
}

function Upcoming({ date }: { date: CalendarDate }) {
  const days = schedule.after(date, 7);
  if (days.length === 0) return null;

  return (
    <section className="flex flex-col gap-2">
      <h2 className="font-bold">Next 7 days</h2>
      <DaysTable days={days} />
    </section>
  );
}

function FullYear({ date }: { date: CalendarDate }) {
  return (
    <details className="flex flex-col gap-2">
      <summary className="cursor-pointer font-bold">
        Full year ({schedule.days.length} days)
      </summary>
      <DaysTable days={schedule.days} selected={date} />
    </details>
  );
}

function DaysTable({
  days,
  selected,
}: {
  days: readonly ScheduleDay<Player>[];
  selected?: CalendarDate;
}) {
  return (
    <Table
      head={["Date", "Player", "Time range", "Rule", "Playlist"]}
      rows={days.map((d) => ({
        key: d.date,
        highlight: d.date === selected,
        cells:
          d.kind === "free"
            ? [
                <DateLink key="date" date={d.date} />,
                "Everyone",
                "Free day",
                "",
                formatPositions(d.playlistPositions),
              ]
            : [
                <DateLink key="date" date={d.date} />,
                d.player,
                d.range,
                d.rule,
                formatPositions(d.playlistPositions),
              ],
      }))}
    />
  );
}

function Table({
  head,
  rows,
}: {
  head: string[];
  rows: {
    key: string;
    highlight?: boolean;
    cells: React.ReactNode[];
  }[];
}) {
  return (
    <table className="w-full border-collapse text-left">
      <thead>
        <tr className="border-b">
          {head.map((h) => (
            <th key={h} className="py-1 pr-4 font-semibold">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr
            key={row.key}
            className={`border-b ${row.highlight ? "bg-muted font-semibold" : ""}`}
          >
            {row.cells.map((cell, i) => (
              <td key={head[i]} className="py-1 pr-4">
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function DateLink({ date }: { date: CalendarDate }) {
  return (
    <Link href={`/debug?date=${date}`} className="underline">
      {date}
    </Link>
  );
}

function formatDate(date: CalendarDate): string {
  const { year, month, day } = parseCalendarDate(date);
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(Date.UTC(year, month - 1, day));
}

/** Shown 1-based, as Spotify numbers the tracks. */
function formatPositions(positions: readonly number[]): string {
  return positions.map((p) => `#${p + 1}`).join(", ");
}
