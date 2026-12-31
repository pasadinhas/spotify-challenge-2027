import { afterEach, describe, expect, it, vi } from "vitest";
import {
  currentDate,
  PREVIEW_PREVIOUS_YEAR,
  resolveDay,
  schedule,
  today,
} from "./schedule";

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
    // Fails if anything changes the order of the year (seed, players, or the
    // number or order of ranges and rules), or renames a range or rule.
    // Only update the snapshot on purpose (`pnpm test -u`), and check the
    // diff only changes text, never the order, once the challenge has started.
    const summary = schedule.days.map((day) =>
      day.kind === "free"
        ? `${day.date} free`
        : `${day.date} ${day.player} ${day.range} | ${day.rule}`,
    );
    expect(summary).toMatchSnapshot();
  });
});

describe("currentDate", () => {
  it("is the date in Lisbon during 2027", () => {
    // 23:30 UTC on Jul 1st is 00:30 on Jul 2nd in Lisbon (UTC+1 in summer).
    expect(currentDate(new Date("2027-07-01T23:30:00Z"))).toBe("2027-07-02");
  });

  it("previews 2026 as the same day in 2027", () => {
    expect(PREVIEW_PREVIOUS_YEAR).toBe(true);
    expect(currentDate(new Date("2026-12-29T12:00:00Z"))).toBe("2027-12-29");
    expect(currentDate(new Date("2026-01-01T12:00:00Z"))).toBe("2027-01-01");
  });

  it("switches the preview off from January 1st 2027 in Lisbon", () => {
    expect(currentDate(new Date("2026-12-31T23:59:00Z"))).toBe("2027-12-31");
    expect(currentDate(new Date("2027-01-01T00:00:00Z"))).toBe("2027-01-01");
  });

  it("leaves other years alone", () => {
    expect(currentDate(new Date("2025-06-01T12:00:00Z"))).toBe("2025-06-01");
    expect(currentDate(new Date("2028-06-01T12:00:00Z"))).toBe("2028-06-01");
  });

  describe("CHALLENGE_TODAY override", () => {
    afterEach(() => {
      vi.unstubAllEnvs();
    });

    it("pretends it's the given day", () => {
      vi.stubEnv("CHALLENGE_TODAY", "2027-07-01");
      expect(currentDate(new Date("2026-12-29T12:00:00Z"))).toBe("2027-07-01");
      expect(today()?.date).toBe("2027-07-01");
    });

    it("is ignored when empty", () => {
      vi.stubEnv("CHALLENGE_TODAY", "");
      expect(currentDate(new Date("2027-03-12T12:00:00Z"))).toBe("2027-03-12");
    });

    it("rejects invalid dates", () => {
      vi.stubEnv("CHALLENGE_TODAY", "2027-02-30");
      expect(() => currentDate()).toThrow(/CHALLENGE_TODAY: .*no such day/);
    });
  });
});

describe("today", () => {
  it("is the schedule day for the current date", () => {
    expect(today(new Date("2027-07-01T23:30:00Z"))?.date).toBe("2027-07-02");
  });

  it("returns undefined outside 2027 and its preview year", () => {
    expect(today(new Date("2025-12-31T12:00:00Z"))).toBeUndefined();
    expect(today(new Date("2028-01-01T12:00:00Z"))).toBeUndefined();
  });
});

describe("resolveDay", () => {
  const during2027 = new Date("2027-05-10T12:00:00Z");
  const before2027 = new Date("2025-12-29T12:00:00Z");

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
