import { describe, expect, it } from "vitest";
import { createRandom, shuffle } from "./random";

const take = (random: () => number, n: number) =>
  Array.from({ length: n }, random);

describe("createRandom", () => {
  it("produces the same sequence for the same seed", () => {
    expect(take(createRandom(42), 10)).toEqual(take(createRandom(42), 10));
  });

  it("produces different sequences for different seeds", () => {
    expect(take(createRandom(1), 10)).not.toEqual(take(createRandom(2), 10));
  });

  it("stays in [0, 1)", () => {
    for (const value of take(createRandom(7), 10_000)) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it("matches the reference mulberry32 output", () => {
    // Guards against accidental changes to the algorithm, which would
    // silently reshuffle the whole year.
    expect(take(createRandom(0), 3)).toEqual([
      0.26642920868471265, 0.0003297457005828619, 0.2232720274478197,
    ]);
  });

  it.each([-1, 1.5, 2 ** 32, Number.NaN])("rejects seed %d", (seed) => {
    expect(() => createRandom(seed)).toThrow(RangeError);
  });
});

describe("shuffle", () => {
  const items = Array.from({ length: 50 }, (_, i) => i);

  it("returns a permutation of the input", () => {
    const result = shuffle(items, createRandom(1));
    expect(result).toHaveLength(items.length);
    expect([...result].sort((a, b) => a - b)).toEqual(items);
  });

  it("does not mutate the input", () => {
    const copy = [...items];
    shuffle(items, createRandom(1));
    expect(items).toEqual(copy);
  });

  it("is deterministic for a given seed", () => {
    expect(shuffle(items, createRandom(9))).toEqual(
      shuffle(items, createRandom(9)),
    );
  });

  it("actually reorders the items", () => {
    expect(shuffle(items, createRandom(9))).not.toEqual(items);
  });

  it("handles empty and single-item arrays", () => {
    expect(shuffle([], createRandom(1))).toEqual([]);
    expect(shuffle(["a"], createRandom(1))).toEqual(["a"]);
  });
});
