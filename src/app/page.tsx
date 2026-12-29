import { connection } from "next/server";
import { Suspense } from "react";
import { getDayView } from "@/challenge/day-view";
import { currentDate } from "@/challenge/schedule";
import { getChallengePlaylist } from "@/challenge/spotify";
import { DateNav } from "@/components/day/date-nav";
import { formatFullDate } from "@/components/day/format";
import { SlotMachine } from "@/components/day/slot-machine";
import { SongCard } from "@/components/day/song-card";
import { type Playlist, SpotifyError } from "@/lib/spotify";

export default function Page(props: PageProps<"/">) {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-10 px-6 py-10">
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

  const { playlist, playlistError } = await loadPlaylist();
  const view = getDayView(
    Array.isArray(date) ? date[0] : date,
    currentDate(),
    playlist,
  );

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
      <SlotMachine slots={view.slots} />
      <section aria-label="Songs" className="flex flex-col gap-5">
        {playlistError && (
          <p role="alert" className="text-sm text-destructive">
            Couldn't load the playlist: {playlistError}
          </p>
        )}
        {view.cards.map((card, i) => (
          // Cards never reorder, and hidden ones have no other identity.
          // biome-ignore lint/suspicious/noArrayIndexKey: stable order
          <SongCard key={i} card={card} />
        ))}
      </section>
    </>
  );
}

async function loadPlaylist(): Promise<{
  playlist?: Playlist;
  playlistError?: string;
}> {
  try {
    return { playlist: await getChallengePlaylist() };
  } catch (error) {
    console.error("Loading the playlist failed:", error);
    return {
      playlistError:
        error instanceof SpotifyError ? error.message : "unexpected error",
    };
  }
}
