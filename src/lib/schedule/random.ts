/** Returns a pseudo-random number in `[0, 1)`. */
export type Random = () => number;

const UINT32_RANGE = 2 ** 32;

/**
 * Seeded pseudo-random number generator (mulberry32).
 *
 * The same seed always produces the same sequence, on any machine. That makes
 * the schedule reproducible without storing it anywhere. Not suitable for
 * anything security-related.
 */
export function createRandom(seed: number): Random {
  if (!Number.isInteger(seed) || seed < 0 || seed >= UINT32_RANGE) {
    throw new RangeError(
      `Seed must be an integer between 0 and ${UINT32_RANGE - 1}, got ${seed}`,
    );
  }

  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / UINT32_RANGE;
  };
}

/** Fisher–Yates shuffle. Returns a new array and leaves `items` untouched. */
export function shuffle<T>(items: readonly T[], random: Random): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
