"use client";

import { useAnimate } from "motion/react";
import { useEffect, useRef, useState } from "react";
import type { Slots } from "@/challenge/day-view";
import { RULES } from "@/challenge/rules";
import { TIME_RANGES } from "@/challenge/time-ranges";

const spinTime = 2800;

export function SlotMachine({ date, slots }: { date: string; slots: Slots }) {
  const [scope, animate] = useAnimate();
  const [spinning, setSpinning] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [preview, setPreview] = useState({ timeRange: "???", rule: "???" });
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    },
    [],
  );

  function spin() {
    if (spinning) return;

    setSpinning(true);
    setRevealed(false);
    void pullLever();
    intervalRef.current = setInterval(() => {
      setPreview({
        timeRange:
          TIME_RANGES[Math.floor(Math.random() * TIME_RANGES.length)].label,
        rule: RULES[Math.floor(Math.random() * RULES.length)].name,
      });
    }, 90);

    timeoutRef.current = setTimeout(() => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      setPreview({ timeRange: slots.top, rule: slots.bottom });
      setSpinning(false);
      setRevealed(true);
    }, spinTime);
  }

  async function pullLever() {
    await animate(
      ".lever-arm",
      { rotateX: -58 },
      { type: "spring", stiffness: 45, damping: 18, mass: 1.4 },
    );
    if (!scope.current) return;

    await new Promise((resolve) => setTimeout(resolve, 300));
    if (!scope.current) return;

    await animate(
      ".lever-arm",
      { rotateX: 0 },
      { type: "spring", stiffness: 80, damping: 17, mass: 1.2 },
    );
  }

  const visible = revealed || spinning;

  return (
    <figure
      ref={scope}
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
              spinning={spinning}
              revealed={revealed}
            />
            <Reel
              label="Rule"
              value={visible ? preview.rule : "Your rule is waiting"}
              spinning={spinning}
              revealed={revealed}
            />
          </div>
          <Lever spinning={spinning} onSpin={spin} revealed={revealed} />
        </div>

        <div className="mt-5 flex flex-col items-center gap-2 text-center">
          <span className="flex items-center gap-2 rounded-full bg-black/30 px-3 py-1.5 text-[10px] font-bold tracking-[0.16em] text-white/55 uppercase">
            <span
              aria-hidden
              className={`size-2 rounded-full ${spinning ? "animate-pulse bg-orange-400" : revealed ? "bg-lime-400" : "bg-white/25"}`}
            />
            {spinning ? "Spinning" : revealed ? "Locked in" : "Ready"}
          </span>
          {revealed && slots.description && (
            <figcaption className="max-w-lg text-sm leading-relaxed text-white/45">
              {slots.description}
            </figcaption>
          )}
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
      className={`slot-reel relative flex min-h-20 flex-col items-center justify-center overflow-hidden rounded-xl border px-3 py-3 text-center sm:min-h-24 sm:px-5 ${revealed ? "border-orange-400/70 bg-orange-400/10" : "border-white/10 bg-muted"}`}
    >
      <span className="mb-1 text-[10px] font-bold tracking-[0.18em] text-white/35 uppercase">
        {label}
      </span>
      <span
        className={`max-w-full text-lg font-bold leading-tight sm:text-2xl ${spinning ? "slot-value-spinning" : revealed ? "slot-value-revealed" : "text-white/35"}`}
      >
        {value}
      </span>
    </div>
  );
}

function Lever({
  spinning,
  revealed,
  onSpin,
}: {
  spinning: boolean;
  revealed: boolean;
  onSpin: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSpin}
      disabled={spinning}
      aria-label={spinning ? "Slot machine is spinning" : "Pull lever to spin"}
      className="group flex w-20 flex-col items-center justify-center gap-4 rounded-2xl p-2 text-center transition-transform hover:scale-[1.03] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary disabled:cursor-wait disabled:opacity-70 sm:w-28"
    >
      <span
        aria-hidden
        className="lever-frame relative flex h-24 w-16 items-end justify-center"
      >
        <span className="absolute bottom-0 z-0 h-5 w-14 rounded-full border border-white/15 bg-muted shadow-lg" />
        <span className="lever-arm origin-bottom absolute bottom-3 left-1/2 z-20 h-18 w-2 -translate-x-1/2 rounded-full bg-linear-to-b from-white/80 to-white/25 shadow-md">
          <span className="lever-ball absolute -top-3 left-1/2 size-8 -translate-x-1/2 rounded-full transition-[filter,scale] group-hover:brightness-110 group-hover:scale-105" />
        </span>
        <span className="absolute bottom-1 left-1/2 z-30 size-4 -translate-x-1/2 rounded-full border-2 border-white/40 bg-muted shadow-inner" />
      </span>
      <span className="rounded-full bg-primary px-3 py-2 text-[10px] leading-tight font-black tracking-[0.12em] text-primary-foreground uppercase shadow-lg transition-colors group-hover:bg-red-400 sm:px-4 sm:text-xs">
        {spinning ? "Rolling…" : revealed ? "Spin again" : "Pull to spin"}
      </span>
    </button>
  );
}
