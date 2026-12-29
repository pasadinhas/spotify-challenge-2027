import { describe, expect, it } from "vitest";
import {
  type ChallengeDay,
  createSchedule,
  isChallengeDay,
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

describe("turn", () => {
  const schedule = createSchedule(config);

  it("counts each player's turns from 1 to 121", () => {
    for (const player of players) {
      const turns = challengeDays(schedule.days)
        .filter((d) => d.player === player)
        .map((d) => d.turn);
      expect(turns).toEqual(Array.from({ length: 121 }, (_, i) => i + 1));
    }
  });
});

describe("schedule.withCombination", () => {
  const schedule = createSchedule(config);
  const day = challengeDays(schedule.days)[100];

  it("returns one day per player with the same range and rule", () => {
    const days = schedule.withCombination(day);
    expect(days).toHaveLength(players.length);
    expect(new Set(days.map((d) => d.player))).toEqual(new Set(players));
    for (const d of days) {
      expect(d.range.id).toBe(day.range.id);
      expect(d.rule.id).toBe(day.rule.id);
    }
    expect(days).toContain(day);
  });

  it("returns the days in date order", () => {
    const dates = schedule.withCombination(day).map((d) => d.date);
    expect(dates).toEqual([...dates].sort());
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

describe("schedule metadata", () => {
  const schedule = createSchedule(config);

  it("exposes the year's bounds, players and turns per player", () => {
    expect(schedule.firstDate).toBe("2027-01-01");
    expect(schedule.lastDate).toBe("2027-12-31");
    expect(schedule.players).toEqual(players);
    expect(schedule.turnsPerPlayer).toBe(121);
  });
});

describe("isChallengeDay", () => {
  const schedule = createSchedule(config);

  it("is false on free days and true otherwise", () => {
    expect(isChallengeDay(schedule.days[0])).toBe(false);
    expect(isChallengeDay(schedule.days[1])).toBe(true);
    expect(isChallengeDay(schedule.days[364])).toBe(false);
  });
});

describe("schedule.after", () => {
  const schedule = createSchedule(config);

  it("returns the next days, not including the given one", () => {
    expect(schedule.after("2027-03-14", 3).map((d) => d.date)).toEqual([
      "2027-03-15",
      "2027-03-16",
      "2027-03-17",
    ]);
  });

  it("stops at the end of the year", () => {
    expect(schedule.after("2027-12-30", 7).map((d) => d.date)).toEqual([
      "2027-12-31",
    ]);
    expect(schedule.after("2027-12-31", 7)).toEqual([]);
  });

  it("handles dates outside the year", () => {
    expect(schedule.after("2026-12-31", 2).map((d) => d.date)).toEqual([
      "2027-01-01",
      "2027-01-02",
    ]);
    expect(schedule.after("2028-01-01", 2)).toEqual([]);
  });

  it("returns nothing for a non-positive count", () => {
    expect(schedule.after("2027-03-14", 0)).toEqual([]);
    expect(schedule.after("2027-03-14", -1)).toEqual([]);
  });
});

describe("schedule.progress", () => {
  const schedule = createSchedule(config);
  const byPlayer = (date: string) =>
    Object.fromEntries(
      schedule.progress(date).map((p) => [p.player, [p.played, p.remaining]]),
    );

  it("has no turns played before or on January 1st", () => {
    expect(byPlayer("2026-06-01")).toEqual({
      Ana: [0, 121],
      Bruno: [0, 121],
      Clara: [0, 121],
    });
    expect(byPlayer("2027-01-01")).toEqual(byPlayer("2026-06-01"));
  });

  it("includes the given day", () => {
    expect(byPlayer("2027-01-02")).toEqual({
      Ana: [1, 120],
      Bruno: [0, 121],
      Clara: [0, 121],
    });
    expect(byPlayer("2027-01-04")).toEqual({
      Ana: [1, 120],
      Bruno: [1, 120],
      Clara: [1, 120],
    });
  });

  it("has every turn played by the end of the year", () => {
    const done = { Ana: [121, 0], Bruno: [121, 0], Clara: [121, 0] };
    expect(byPlayer("2027-12-30")).toEqual(done);
    expect(byPlayer("2027-12-31")).toEqual(done);
    expect(byPlayer("2028-06-01")).toEqual(done);
  });

  it("matches each day's turn counter", () => {
    for (const day of challengeDays(schedule.days)) {
      const mine = schedule
        .progress(day.date)
        .find((p) => p.player === day.player);
      expect(mine?.played).toBe(day.turn);
    }
  });
});
