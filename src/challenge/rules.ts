/**
 * The 11 rules, one per slot on the bottom reel.
 *
 * Changing the number of rules or their order reshuffles the whole year.
 * Renaming one only changes its text.
 */
export const RULES = [
  "Male lead vocals",
  "Female lead vocals",
  "Instrumental (no vocals)",
  "Under 3 minutes",
  "Over 4½ minutes",
  "Sung in Portuguese",
  "Band or group",
  "Solo artist",
  "Live recording",
  "Duet or collaboration",
  "Wildcard: any song",
] as const;
