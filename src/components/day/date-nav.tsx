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
    <nav className="flex items-center justify-center gap-6">
      <NavButton to={previous} label="Previous day">
        &lt;
      </NavButton>
      <h1 className="min-w-48 text-center text-2xl">
        <time dateTime={date}>{formatFullDate(date)}</time>
      </h1>
      <NavButton to={next} label="Next day">
        &gt;
      </NavButton>
    </nav>
  );
}

const buttonClass =
  "flex size-10 items-center justify-center rounded-lg border-2 border-foreground text-lg";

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
    <Link
      href={`/?date=${to}`}
      aria-label={label}
      className={`${buttonClass} hover:bg-muted`}
    >
      {children}
    </Link>
  );
}
