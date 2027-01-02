"use client";

import { useEffect, useRef, useState } from "react";
import type { Slots } from "@/challenge/day-view";
import { RULES } from "@/challenge/rules";
import { TIME_RANGES } from "@/challenge/time-ranges";
import { Lever } from "./lever";

/** When each reel stops, in ms after the lever is pulled. */
const RANGE_STOPS_AT = 2000;
const RULE_STOPS_AT = 2600;

type Locked = { range: boolean; rule: boolean };
const UNLOCKED: Locked = { range: false, rule: false };
const ALL_LOCKED: Locked = { range: true, rule: true };

export function SlotMachine({
  date,
  slots,
  initiallyRevealed = false,
  onRevealed,
}: {
  date: string;
  slots: Slots;
  /** Start with both reels already showing `slots`, without spinning. */
  initiallyRevealed?: boolean;
  /** Called when both reels have stopped. */
  onRevealed?: () => void;
}) {
  const initialLock = initiallyRevealed ? ALL_LOCKED : UNLOCKED;
  const [spinning, setSpinning] = useState(false);
  const [locked, setLocked] = useState<Locked>(initialLock);
  const [preview, setPreview] = useState(
    initiallyRevealed
      ? { timeRange: slots.range, rule: slots.rule }
      : { timeRange: "???", rule: "???" },
  );
  // The interval reads this, so a stopped reel stays put while the other spins.
  const lockedRef = useRef<Locked>(initialLock);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const timeoutsRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(
    () => () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      for (const timeout of timeoutsRef.current) clearTimeout(timeout);
    },
    [],
  );

  function lock(next: Locked) {
    lockedRef.current = next;
    setLocked(next);
  }

  function spin() {
    if (spinning) return;

    setSpinning(true);
    lock(UNLOCKED);
    intervalRef.current = setInterval(() => {
      setPreview((current) => ({
        timeRange: lockedRef.current.range
          ? current.timeRange
          : TIME_RANGES[Math.floor(Math.random() * TIME_RANGES.length)],
        rule: lockedRef.current.rule
          ? current.rule
          : RULES[Math.floor(Math.random() * RULES.length)],
      }));
    }, 90);

    timeoutsRef.current = [
      setTimeout(() => {
        lock({ range: true, rule: false });
        setPreview((current) => ({ ...current, timeRange: slots.range }));
      }, RANGE_STOPS_AT),
      setTimeout(() => {
        if (intervalRef.current) clearInterval(intervalRef.current);
        lock(ALL_LOCKED);
        setPreview({ timeRange: slots.range, rule: slots.rule });
        setSpinning(false);
        onRevealed?.();
      }, RULE_STOPS_AT),
    ];
  }

  const visible = spinning || locked.rule;

  return (
    <figure
      aria-label={`Daily challenge slot machine for ${date}`}
      className="flex flex-col items-center gap-5"
    >
      <div
        className={`slot-machine w-full rounded-[2rem] border border-white/10 bg-card p-4 shadow-2xl sm:p-7 ${spinning ? "is-spinning" : ""}`}
      >
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 sm:gap-6">
          <div className="flex min-w-0 flex-col gap-3 rounded-2xl border border-white/10 bg-black/40 p-3 sm:gap-4 sm:p-5">
            <Reel
              label="Time range"
              value={visible ? preview.timeRange : "Spin to reveal"}
              spinning={spinning && !locked.range}
              revealed={locked.range}
            />
            <Reel
              label="Rule"
              value={visible ? preview.rule : "Your rule is waiting"}
              spinning={spinning && !locked.rule}
              revealed={locked.rule}
            />
          </div>
          <Lever spinning={spinning} onSpin={spin} />
        </div>
      </div>
    </figure>
  );
}

function Reel({
  label,
  value,
  spinning,
  revealed,
}: {
  label: string;
  value: string;
  spinning: boolean;
  revealed: boolean;
}) {
  return (
    <div
      className={`slot-reel @container relative flex min-h-20 flex-col items-center justify-center overflow-hidden rounded-xl border px-3 py-3 text-center sm:min-h-24 sm:px-5 ${revealed ? "border-orange-400/70 bg-orange-400/10" : "border-white/10 bg-muted"}`}
    >
      <span className="mb-1 text-[10px] font-bold tracking-[0.18em] text-white/35 uppercase">
        {label}
      </span>
      <span
        // Scale with the reel's width so the longest value ("Instrumental (no
        // vocals)", ~11em in Geist bold) stays on one line. The size depends
        // only on the width, so it doesn't jump while the reel spins.
        className={`max-w-full whitespace-nowrap text-[length:clamp(0.75rem,8cqi,1.5rem)] font-bold leading-tight ${spinning ? "slot-value-spinning" : revealed ? "slot-value-revealed" : "text-white/35"}`}
      >
        {value}
      </span>
    </div>
  );
}
