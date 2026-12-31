"use client";

import { LoaderCircleIcon, SearchIcon, XIcon } from "lucide-react";
import Image from "next/image";
import { useEffect, useState } from "react";
import {
  MAX_QUERY_LENGTH,
  MIN_QUERY_LENGTH,
  type SearchResponse,
  type SearchResult,
} from "@/challenge/search-api";
import { formatDayMonth } from "@/components/day/format";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

/** Wait this long after the last keystroke before searching. */
const DEBOUNCE_MS = 250;

type State =
  | { kind: "idle" }
  | { kind: "loading"; previous: SearchResponse | null }
  | { kind: "done"; response: SearchResponse }
  | { kind: "error"; message: string };

/** A search button that opens a dialog for finding songs from every year. */
export function SongSearch() {
  const [query, setQuery] = useState("");
  const [state, setState] = useState<State>({ kind: "idle" });
  const trimmed = query.trim();

  useEffect(() => {
    if (trimmed.length < MIN_QUERY_LENGTH) {
      setState({ kind: "idle" });
      return;
    }

    setState((s) => ({
      kind: "loading",
      previous:
        s.kind === "done"
          ? s.response
          : s.kind === "loading"
            ? s.previous
            : null,
    }));
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(
          `/api/search?q=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal },
        );
        const body = await response.json();
        if (!response.ok) throw new Error(body.error ?? `${response.status}`);
        setState({ kind: "done", response: body as SearchResponse });
      } catch (error) {
        if (controller.signal.aborted) return;
        setState({ kind: "error", message: (error as Error).message });
      }
    }, DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [trimmed]);

  const response =
    state.kind === "done"
      ? state.response
      : state.kind === "loading"
        ? state.previous
        : null;

  return (
    <Dialog>
      <DialogTrigger
        aria-label="Search songs"
        className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-white/75 transition-colors hover:border-primary/70 hover:bg-primary/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <SearchIcon className="size-5" />
      </DialogTrigger>
      <DialogContent
        showCloseButton={false}
        className="top-4 flex max-h-[calc(100dvh-2rem)] translate-y-0 flex-col gap-3 p-3 sm:top-[10vh] sm:max-h-[80vh] sm:max-w-lg data-closed:zoom-out-100 data-open:zoom-in-100"
      >
        <DialogTitle className="sr-only">Search songs</DialogTitle>
        <div className="flex items-center gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 focus-within:border-primary/70">
            {state.kind === "loading" ? (
              <LoaderCircleIcon className="size-5 shrink-0 animate-spin text-muted-foreground" />
            ) : (
              <SearchIcon className="size-5 shrink-0 text-muted-foreground" />
            )}
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              maxLength={MAX_QUERY_LENGTH}
              placeholder="Song or artist"
              aria-label="Song or artist"
              enterKeyHint="search"
              autoComplete="off"
              className="h-11 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
            />
          </div>
          <DialogClose
            aria-label="Close"
            className="flex size-11 shrink-0 items-center justify-center rounded-xl text-white/75 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-primary"
          >
            <XIcon className="size-5" />
          </DialogClose>
        </div>

        <div className="-mx-3 min-h-0 flex-1 overflow-y-auto px-3">
          {state.kind === "error" ? (
            <Message role="alert">Search failed: {state.message}</Message>
          ) : response ? (
            <Results response={response} />
          ) : (
            state.kind === "idle" && (
              <Message>Search every year's songs by title or artist.</Message>
            )
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Results({ response }: { response: SearchResponse }) {
  const { results, total, unavailable } = response;
  return (
    <>
      {unavailable.length > 0 && (
        <Message role="alert">
          Couldn't search {unavailable.join(", ")}. Try again later.
        </Message>
      )}
      {results.length === 0 ? (
        <Message>No songs found.</Message>
      ) : (
        <ul className="flex flex-col gap-1 pb-1">
          {results.map((result) => (
            <li key={`${result.year}-${result.track.id}-${result.date}`}>
              <ResultRow result={result} />
            </li>
          ))}
        </ul>
      )}
      {total > results.length && (
        <Message>
          Showing {results.length} of {total}. Type more to narrow it down.
        </Message>
      )}
    </>
  );
}

function ResultRow({ result }: { result: SearchResult }) {
  const { track, year, date, addedBy } = result;
  const details = [String(year), date && formatDayMonth(date)].filter(Boolean);

  return (
    <a
      href={track.url}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
    >
      {track.imageUrl ? (
        <Image
          src={track.imageUrl}
          alt=""
          width={48}
          height={48}
          className="size-12 shrink-0 rounded-lg border border-white/10 object-cover"
        />
      ) : (
        <div className="size-12 shrink-0 rounded-lg border border-white/10 bg-white/5" />
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate font-semibold">{track.name}</span>
        <span className="truncate text-muted-foreground">
          {track.artists.join(", ")}
        </span>
        <span className="truncate text-xs text-muted-foreground">
          {addedBy && (
            <span className="font-medium text-foreground">{addedBy} · </span>
          )}
          {details.join(" · ")}
        </span>
      </div>
    </a>
  );
}

function Message({
  children,
  role,
}: {
  children: React.ReactNode;
  role?: "alert";
}) {
  return (
    <p
      role={role}
      className={`px-1 py-6 text-center text-sm ${role === "alert" ? "text-destructive" : "text-muted-foreground"}`}
    >
      {children}
    </p>
  );
}
