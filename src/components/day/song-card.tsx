import Image from "next/image";
import type { DayCard } from "@/challenge/day-view";
import type { Track } from "@/lib/spotify";
import { formatDayMonth } from "./format";

export function SongCard({ card }: { card: DayCard }) {
  if (card.kind === "hidden") {
    return (
      <article className="flex flex-col gap-1 opacity-65">
        <CardHeader title="???" when="???" />
        <EmptySlot text="Someone gets this one later in the year" />
      </article>
    );
  }

  const title = card.kind === "turn" ? card.player : "Free song";
  const when = card.isToday ? "Today" : formatDayMonth(card.date);
  const waiting =
    card.kind === "turn" ? `Waiting for ${card.player}` : "Waiting for a song";

  return (
    <article
      aria-current={card.isSelected ? "date" : undefined}
      className={
        card.isSelected
          ? "-mx-3 flex flex-col gap-1 rounded-2xl border border-orange-400/70 bg-orange-400/10 px-3 pt-2 pb-3"
          : "flex flex-col gap-1"
      }
    >
      <CardHeader title={title} when={when} />
      {card.track ? (
        <TrackRow track={card.track} />
      ) : (
        <EmptySlot text={waiting} />
      )}
    </article>
  );
}

function CardHeader({ title, when }: { title: string; when: string }) {
  return (
    <header className="flex items-baseline justify-between px-1">
      <h3 className="text-lg font-semibold">{title}</h3>
      <span className="text-xs text-muted-foreground">{when}</span>
    </header>
  );
}

function TrackRow({ track }: { track: Track }) {
  return (
    <a
      href={track.url}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center gap-4 rounded-2xl border border-white/10 bg-card p-3 transition-colors hover:border-white/20 hover:bg-muted"
    >
      {track.imageUrl ? (
        <Image
          src={track.imageUrl}
          alt=""
          width={80}
          height={80}
          className="size-20 shrink-0 rounded-xl border border-white/10 object-cover"
        />
      ) : (
        <div className="size-20 shrink-0 rounded-xl border border-white/10 bg-white/5" />
      )}
      <div className="flex min-w-0 flex-col">
        <span className="truncate">{track.artists.join(", ")}</span>
        <span className="truncate font-semibold">{track.name}</span>
        {track.releaseYear && (
          <span className="text-xs text-muted-foreground">
            {track.releaseYear}
          </span>
        )}
      </div>
    </a>
  );
}

function EmptySlot({ text }: { text: string }) {
  return (
    <div className="flex h-27 items-center justify-center rounded-2xl border border-dashed border-white/20 bg-white/2 px-4 text-center text-sm text-muted-foreground">
      {text}
    </div>
  );
}
