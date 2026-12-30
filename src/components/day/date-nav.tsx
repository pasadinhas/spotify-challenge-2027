import Link from "next/link";
import type { CalendarDate } from "@/lib/schedule";
import { formatFullDate } from "./format";

export function DateNav({
  date,
  previous,
  next,
}: {
  date: CalendarDate;
  previous: CalendarDate | null;
  next: CalendarDate | null;
}) {
  return (
    <nav className="mx-auto flex w-full max-w-2xl items-center justify-between gap-3 rounded-2xl border border-white/10 bg-card px-3 py-3 sm:px-5">
      <NavButton to={previous} label="Previous day">
        ←
      </NavButton>
      <h2 className="min-w-0 flex-1 text-center text-xl font-bold tracking-tight sm:text-3xl">
        <time dateTime={date}>{formatFullDate(date)}</time>
      </h2>
      <NavButton to={next} label="Next day">
        →
      </NavButton>
    </nav>
  );
}

const buttonClass =
  "flex size-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-lg text-white/75 transition-colors hover:border-primary/70 hover:bg-primary/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

function NavButton({
  to,
  label,
  children,
}: {
  to: CalendarDate | null;
  label: string;
  children: React.ReactNode;
}) {
  if (!to) {
    return (
      <span aria-hidden className={`${buttonClass} opacity-25`}>
        {children}
      </span>
    );
  }
  return (
    <Link href={`/?date=${to}`} aria-label={label} className={buttonClass}>
      {children}
    </Link>
  );
}
