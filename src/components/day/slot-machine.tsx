import type { Slots } from "@/challenge/day-view";

export function SlotMachine({ slots }: { slots: Slots }) {
  return (
    <figure className="flex flex-col items-center gap-3">
      <div className="flex items-center">
        <div className="flex w-72 flex-col gap-3 rounded-3xl border-2 border-foreground p-5">
          <Reel label="Time range" value={slots.top} />
          <Reel label="Rule" value={slots.bottom} />
        </div>
        <Lever />
      </div>
      {slots.description && (
        <figcaption className="max-w-sm text-center text-sm text-muted-foreground">
          {slots.description}
        </figcaption>
      )}
    </figure>
  );
}

function Reel({ label, value }: { label: string; value: string }) {
  return (
    <div
      role="img"
      aria-label={`${label}: ${value}`}
      className="flex h-16 items-center justify-center rounded-xl border-2 border-foreground px-3 text-center text-2xl font-semibold"
    >
      {value}
    </div>
  );
}

/** Decorative only. */
function Lever() {
  return (
    <div
      aria-hidden
      className="flex h-40 flex-col items-center self-start pt-2"
    >
      <div className="size-7 rounded-full border-2 border-foreground" />
      <div className="h-24 w-1.5 rounded-b bg-foreground" />
    </div>
  );
}
