import type { Rule } from "@/lib/schedule";

/**
 * Placeholders until the real rules are decided.
 *
 * Changing `name` or `description` later keeps the schedule as it is.
 * Changing the number of rules, their order or their `id`s does not.
 */
export const RULES: readonly Rule[] = Array.from({ length: 11 }, (_, i) => ({
  id: `rule-${String(i + 1).padStart(2, "0")}`,
  name: `Rule #${i + 1}`,
  description: "To be decided",
}));
