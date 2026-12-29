import type { TimeRange } from "@/lib/schedule";

/** Release-year ranges, both ends inclusive. */
export const TIME_RANGES: readonly TimeRange[] = [
  { id: "pre-1970", label: "Before 1970", from: null, to: 1969 },
  { id: "1970s", label: "1970s", from: 1970, to: 1979 },
  { id: "1980-1984", label: "1980–1984", from: 1980, to: 1984 },
  { id: "1985-1989", label: "1985–1989", from: 1985, to: 1989 },
  { id: "1990-1994", label: "1990–1994", from: 1990, to: 1994 },
  { id: "1995-1999", label: "1995–1999", from: 1995, to: 1999 },
  { id: "2000-2004", label: "2000–2004", from: 2000, to: 2004 },
  { id: "2005-2009", label: "2005–2009", from: 2005, to: 2009 },
  { id: "2010-2014", label: "2010–2014", from: 2010, to: 2014 },
  { id: "2015-2019", label: "2015–2019", from: 2015, to: 2019 },
  { id: "2020-onwards", label: "2020 onwards", from: 2020, to: null },
];
