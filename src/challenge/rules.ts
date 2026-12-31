import type { Rule } from "@/lib/schedule";

/**
 * The 11 rules, one per slot on the bottom reel.
 *
 * Changing `name` later keeps the schedule as it is.
 * Changing the number of rules, their order or their `id`s does not.
 */
export const RULES: readonly Rule[] = [
  { id: "rule-01", name: "Male lead vocals" },
  { id: "rule-02", name: "Female lead vocals" },
  { id: "rule-03", name: "Instrumental (no vocals)" },
  { id: "rule-04", name: "Under 3 minutes" },
  { id: "rule-05", name: "Over 4½ minutes" },
  { id: "rule-06", name: "Sung in Portuguese" },
  { id: "rule-07", name: "Band or group" },
  { id: "rule-08", name: "Solo artist" },
  { id: "rule-09", name: "Live recording" },
  { id: "rule-10", name: "Duet or collaboration" },
  { id: "rule-11", name: "Wildcard: any song" },
];
