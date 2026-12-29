import { describe, expect, it } from "vitest";
import {
  type ChallengeDay,
  createSchedule,
  type Rule,
  type ScheduleConfig,
  type TimeRange,
} from "./schedule";

const players = ["Ana", "Bruno", "Clara"] as const;
type Player = (typeof players)[number];

const ranges: TimeRange[] = Array.from({ length: 11 }, (_, i) => ({
  id: `range-${i}`,
  label: `Range ${i}`,
  from: 1960 + i * 5,
  to: 1964 + i * 5,
}));

const rules: Rule[] = Array.from({ length: 11 }, (_, i) => ({
  id: `rule-${i}`,
  name: `Rule ${i}`,
  description: `Description ${i}`,
}));

const config: ScheduleConfig<Player> = {
  year: 2027,
  seed: 1234,
  players,
  ranges,
  rules,
};

const challengeDays = (
  days: ReturnType<typeof createSchedule<Player>>["days"],
) => days.filter((d): d is ChallengeDay<Player> => d.kind === "challenge");

const combinationKey = (d: ChallengeDay<Player>) =>
  `${d.range.id}/${d.rule.id}`;

describe("createSchedule", () => {
  const schedule = createSchedule(config);

  it("has one day per day of the year, in order", () => {
    expect(schedule.days).toHaveLength(365);
    expect(schedule.days[0].date).toBe("2027-01-01");
    expect(schedule.days[364].date).toBe("2027-12-31");
    schedule.days.forEach((day, i) => {
      expect(day.dayOfYear).toBe(i);
    });
  });

  it("makes January 1st and December 31st free days for everyone", () => {
    for (const day of [schedule.days[0], schedule.days[364]]) {
      expect(day.kind).toBe("free");
      expect(day.kind === "free" && day.players).toEqual(players);
    }
    expect(challengeDays(schedule.days)).toHaveLength(363);
  });

  it("rotates players in order starting on January 2nd", () => {
    challengeDays(schedule.days).forEach((day, i) => {
      expect(day.player).toBe(players[i % players.length]);
    });
    expect(schedule.on("2027-01-02")).toMatchObject({ player: "Ana" });
    expect(schedule.on("2027-01-03")).toMatchObject({ player: "Bruno" });
    expect(schedule.on("2027-01-04")).toMatchObject({ player: "Clara" });
    expect(schedule.on("2027-12-30")).toMatchObject({ player: "Clara" });
  });

  it("gives each player every combination exactly once", () => {
    const days = challengeDays(schedule.days);
    for (const player of players) {
      const keys = days.filter((d) => d.player === player).map(combinationKey);
      expect(keys).toHaveLength(121);
      expect(new Set(keys).size).toBe(121);
    }
  });

  it("does not give players the combinations in the same order", () => {
    const days = challengeDays(schedule.days);
    const [first, second] = players.map((player) =>
      days.filter((d) => d.player === player).map(combinationKey),
    );
    expect(first).not.toEqual(second);
  });

  it("assigns contiguous playlist positions: 3 on free days, 1 otherwise", () => {
    expect(schedule.days[0].playlistPositions).toEqual([0, 1, 2]);
    expect(schedule.days[1].playlistPositions).toEqual([3]);
    expect(schedule.days[363].playlistPositions).toEqual([365]);
    expect(schedule.days[364].playlistPositions).toEqual([366, 367, 368]);

    const all = schedule.days.flatMap((d) => d.playlistPositions);
    expect(all).toEqual(Array.from({ length: 369 }, (_, i) => i));
    expect(schedule.playlistLength).toBe(369);
  });

  it("is deterministic for a given seed", () => {
    expect(createSchedule(config).days).toEqual(schedule.days);
  });

  it("changes with the seed", () => {
    const other = createSchedule({ ...config, seed: 4321 });
    expect(challengeDays(other.days).map(combinationKey)).not.toEqual(
      challengeDays(schedule.days).map(combinationKey),
    );
  });

  it("keeps the schedule when rules and ranges are renamed", () => {
    const renamed = createSchedule({
      ...config,
      rules: rules.map((r) => ({ ...r, name: `${r.name}!`, description: "x" })),
      ranges: ranges.map((r) => ({ ...r, label: `${r.label}!` })),
    });
    expect(challengeDays(renamed.days).map(combinationKey)).toEqual(
      challengeDays(schedule.days).map(combinationKey),
    );
  });
});

describe("schedule.on", () => {
  const schedule = createSchedule(config);

  it("returns the day for a date in the year", () => {
    expect(schedule.on("2027-03-14")).toBe(schedule.days[72]);
  });

  it("returns undefined for dates in other years", () => {
    expect(schedule.on("2026-12-31")).toBeUndefined();
    expect(schedule.on("2028-01-01")).toBeUndefined();
  });

  it("throws on invalid dates", () => {
    expect(() => schedule.on("2027-02-29")).toThrow(RangeError);
    expect(() => schedule.on("today")).toThrow(RangeError);
  });
});

describe("config validation", () => {
  it("rejects configs whose turns don't fill the year", () => {
    expect(() => createSchedule({ ...config, rules: rules.slice(1) })).toThrow(
      /3 players × 11 ranges × 10 rules = 330 turns, but 2027 has 363 days/,
    );
    expect(() => createSchedule({ ...config, year: 2028 })).toThrow(
      /2028 has 364 days/,
    );
  });

  it("rejects duplicates", () => {
    expect(() =>
      createSchedule({ ...config, players: ["Ana", "Ana", "Clara"] }),
    ).toThrow(/Duplicate entry "Ana" in players/);
    expect(() =>
      createSchedule({ ...config, rules: [...rules.slice(1), rules[1]] }),
    ).toThrow(/Duplicate entry "rule-1" in rules/);
  });

  it("rejects empty lists", () => {
    expect(() => createSchedule({ ...config, ranges: [] })).toThrow(
      /At least one entry is required in ranges/,
    );
  });

  it("rejects invalid seeds", () => {
    expect(() => createSchedule({ ...config, seed: -1 })).toThrow(RangeError);
  });
});
