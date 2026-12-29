import { describe, expect, it } from "vitest";
import { resolveDay, schedule, today } from "./schedule";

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

describe("resolveDay", () => {
  const during2027 = new Date("2027-05-10T12:00:00Z");
  const before2027 = new Date("2026-12-29T12:00:00Z");

  it("uses the requested date when it is valid", () => {
    expect(resolveDay("2027-03-14", during2027)).toEqual({
      day: schedule.on("2027-03-14"),
    });
  });

  it("falls back to today when no date is requested", () => {
    expect(resolveDay(undefined, during2027).day.date).toBe("2027-05-10");
  });

  it("falls back to January 1st when today is outside 2027", () => {
    expect(resolveDay(undefined, before2027).day.date).toBe("2027-01-01");
  });

  it("reports malformed and non-existent dates", () => {
    expect(resolveDay("today", during2027)).toMatchObject({
      day: { date: "2027-05-10" },
      error: expect.stringMatching(/expected YYYY-MM-DD/),
    });
    expect(resolveDay("2027-02-29", during2027)).toMatchObject({
      day: { date: "2027-05-10" },
      error: expect.stringMatching(/no such day/),
    });
  });

  it("reports dates outside 2027", () => {
    expect(resolveDay("2028-01-01", during2027)).toEqual({
      day: schedule.on("2027-05-10"),
      error: "2028-01-01 is outside 2027",
    });
  });
});
