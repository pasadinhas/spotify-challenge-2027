/**
 * The 11 release-year ranges, one per slot on the top reel. Both ends are
 * inclusive.
 *
 * Changing the number of ranges or their order reshuffles the whole year.
 * Renaming one only changes its text.
 */
export const TIME_RANGES = [
  "Before 1970",
  "1970s",
  "1980–1984",
  "1985–1989",
  "1990–1994",
  "1995–1999",
  "2000–2004",
  "2005–2009",
  "2010–2014",
  "2015–2019",
  "2020 onwards",
] as const;
