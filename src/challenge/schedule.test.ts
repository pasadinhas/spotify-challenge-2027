import { describe, expect, it } from "vitest";
import { schedule, today } from "./schedule";

describe("2027 schedule", () => {
  it("builds a valid schedule for 2027", () => {
    expect(schedule.year).toBe(2027);
    expect(schedule.days).toHaveLength(365);
    expect(schedule.playlistLength).toBe(369);
  });

  it("starts with Carlos, then Daniel, then Miguel", () => {
    expect(schedule.on("2027-01-02")).toMatchObject({ player: "Carlos" });
    expect(schedule.on("2027-01-03")).toMatchObject({ player: "Daniel" });
    expect(schedule.on("2027-01-04")).toMatchObject({ player: "Miguel" });
  });

  it("matches the committed snapshot", () => {
    // Fails if anything changes the order of the year (seed, players,
    // ranges, rules, or the shuffle itself). Only update the snapshot
    // on purpose, and never after the challenge has started.
    const summary = schedule.days.map((day) =>
      day.kind === "free"
        ? `${day.date} free`
        : `${day.date} ${day.player} ${day.range.id} ${day.rule.id}`,
    );
    expect(summary).toMatchSnapshot();
  });
});

describe("today", () => {
  it("uses Lisbon time", () => {
    // 23:30 UTC on Jul 1st is 00:30 on Jul 2nd in Lisbon (UTC+1 in summer).
    expect(today(new Date("2027-07-01T23:30:00Z"))?.date).toBe("2027-07-02");
  });

  it("returns undefined outside 2027", () => {
    expect(today(new Date("2026-12-31T12:00:00Z"))).toBeUndefined();
  });
});
