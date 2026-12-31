"use client";

import { type ReactNode, useState } from "react";
import type { Slots } from "@/challenge/day-view";
import { SlotMachine } from "./slot-machine";

/**
 * The slot machine, and the songs below it.
 *
 * If `revealed`, the reels start on the result and the songs show straight
 * away. Otherwise the songs stay hidden until the slot machine is spun.
 *
 * Spinning is only remembered while the page is open. Give this a `key` per
 * date, so spinning one day doesn't reveal another.
 */
export function DayReveal({
  date,
  slots,
  revealed,
  children,
}: {
  date: string;
  slots: Slots;
  revealed: boolean;
  /** The songs. */
  children: ReactNode;
}) {
  const [spun, setSpun] = useState(false);

  return (
    <>
      <SlotMachine
        date={date}
        slots={slots}
        initiallyRevealed={revealed}
        onRevealed={() => setSpun(true)}
      />
      {revealed || spun ? (
        children
      ) : (
        <p className="flex h-27 items-center justify-center rounded-2xl border border-dashed border-white/20 bg-white/2 px-4 text-center text-sm text-muted-foreground">
          Pull the lever to see the songs
        </p>
      )}
    </>
  );
}
