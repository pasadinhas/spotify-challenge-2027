import { connection } from "next/server";
import { Suspense } from "react";
import { getDayView } from "@/challenge/day-view";
import { currentDate, schedule } from "@/challenge/schedule";
import { getChallengePlaylist } from "@/challenge/spotify";
import { DateNav } from "@/components/day/date-nav";
import { DayReveal } from "@/components/day/day-reveal";
import { formatFullDate } from "@/components/day/format";
import { SongCard } from "@/components/day/song-card";
import { SongSearch } from "@/components/search/song-search";

export default function Page(props: PageProps<"/">) {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col gap-8 px-5 py-8 sm:px-8 sm:py-12">
      <header className="relative flex flex-col items-center px-12 text-center">
        <h1 className="text-4xl font-black tracking-tight sm:text-6xl">
          Spotify <span className="text-primary">Challenge</span>{" "}
          <span className="text-muted-foreground">{schedule.year}</span>
        </h1>
        <div className="absolute top-0 right-0">
          <SongSearch />
        </div>
      </header>
      <Suspense fallback={<p className="text-center">Loading…</p>}>
        <Day searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

async function Day({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const { date } = await searchParams;
  // Render on every request, so "today" is the real current date.
  await connection();

  const result = await getChallengePlaylist();
  const view = getDayView(
    Array.isArray(date) ? date[0] : date,
    currentDate(),
    result.ok ? result.playlist : undefined,
  );
  const playlistError = result.ok ? null : result.error;

  if (view.kind === "not-started") {
    return (
      <p className="text-center text-lg">
        The challenge starts on {formatFullDate(view.startsOn)}.
      </p>
    );
  }

  return (
    <>
      <DateNav date={view.day.date} previous={view.previous} next={view.next} />
      {view.error && (
        <p role="alert" className="-mt-6 text-center text-sm text-destructive">
          {view.error}. Showing {formatFullDate(view.day.date)} instead.
        </p>
      )}
      {playlistError && (
        <p role="alert" className="text-sm text-destructive">
          Couldn't load the playlist: {playlistError}
        </p>
      )}
      <DayReveal
        key={view.day.date}
        date={view.day.date}
        slots={view.slots}
        revealed={view.revealed}
      >
        <section aria-label="Songs" className="flex flex-col gap-5">
          {view.cards.map((card, i) => (
            // Cards never reorder, and hidden ones have no other identity.
            // biome-ignore lint/suspicious/noArrayIndexKey: stable order
            <SongCard key={i} card={card} />
          ))}
        </section>
      </DayReveal>
    </>
  );
}
