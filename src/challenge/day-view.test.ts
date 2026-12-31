import { describe, expect, it } from "vitest";
import { type CalendarDate, isChallengeDay } from "@/lib/schedule";
import type { Playlist, Track } from "@/lib/spotify";
import { type DayView, FREE_DAY_SLOTS, getDayView } from "./day-view";
import { schedule } from "./schedule";

/** A playlist with `count` songs, where song N is at position N. */
function playlistWith(count: number): Playlist {
  return {
    id: "test",
    name: "Test",
    description: "",
    ownerName: "",
    public: true,
    url: "",
    snapshotId: "",
    items: Array.from({ length: count }, (_, position) => ({
      position,
      addedAt: "",
      addedBy: null,
      track: { name: `Song ${position}` } as Track,
    })),
  };
}

const full = playlistWith(schedule.playlistLength);

function dayView(
  requested: string | undefined,
  today: CalendarDate,
  playlist: Playlist = full,
) {
  const view = getDayView(requested, today, playlist);
  if (view.kind !== "day") throw new Error(`Expected a day, got ${view.kind}`);
  return view;
}

const songNames = (view: Extract<DayView, { kind: "day" }>) =>
  view.cards.map((c) => (c.kind === "hidden" ? "hidden" : c.track?.name));

// A combination whose three turns are spread over the year.
const turns = schedule.withCombination(
  schedule.days.filter(isChallengeDay)[150],
);
const [first, second, third] = turns;

describe("getDayView", () => {
  it("says the challenge hasn't started before 2027", () => {
    expect(getDayView(undefined, "2026-12-29", full)).toEqual({
      kind: "not-started",
      startsOn: "2027-01-01",
    });
  });

  it("shows today when no date is requested", () => {
    expect(dayView(undefined, "2027-03-12").day.date).toBe("2027-03-12");
  });

  it("shows the requested date", () => {
    expect(dayView("2027-02-04", "2027-03-12").day.date).toBe("2027-02-04");
  });

  it.each([
    ["2027-03-13", "2027-03-13 hasn't happened yet"],
    ["2027-12-31", "2027-12-31 hasn't happened yet"],
    ["2028-01-01", "2028-01-01 is outside 2027"],
    ["2026-12-31", "2026-12-31 is outside 2027"],
  ])("refuses %s and shows today instead", (requested, error) => {
    const view = dayView(requested, "2027-03-12");
    expect(view.day.date).toBe("2027-03-12");
    expect(view.error).toBe(error);
  });

  it("refuses malformed dates", () => {
    const view = dayView("2027-02-30", "2027-03-12");
    expect(view.day.date).toBe("2027-03-12");
    expect(view.error).toMatch(/no such day/);
  });

  it("shows every day once the year is over, defaulting to December 31st", () => {
    const view = dayView(undefined, "2028-02-01");
    expect(view.day.date).toBe("2027-12-31");
    expect(view.next).toBeNull();
    expect(dayView("2027-12-30", "2028-02-01").error).toBeNull();
  });

  describe("navigation", () => {
    it("links to the previous and next days", () => {
      const view = dayView("2027-02-04", "2027-03-12");
      expect(view.previous).toBe("2027-02-03");
      expect(view.next).toBe("2027-02-05");
    });

    it("has no previous day on January 1st", () => {
      expect(dayView("2027-01-01", "2027-03-12").previous).toBeNull();
    });

    it("has no next day on today", () => {
      expect(dayView(undefined, "2027-03-12").next).toBeNull();
    });
  });

  describe("challenge days", () => {
    it("shows the combination on the slots", () => {
      const view = dayView(second.date, second.date);
      expect(view.slots).toEqual({
        range: second.range,
        rule: second.rule,
      });
    });

    it("has one card per turn with this combination, in date order", () => {
      const view = dayView(third.date, third.date);
      expect(view.cards).toMatchObject(
        turns.map((t) => ({ kind: "turn", player: t.player, date: t.date })),
      );
    });

    it("hides turns after today, including who and when", () => {
      const view = dayView(first.date, first.date);
      expect(view.cards).toEqual([
        expect.objectContaining({ kind: "turn", player: first.player }),
        { kind: "hidden" },
        { kind: "hidden" },
      ]);
    });

    it("reveals turns based on today, not on the date being viewed", () => {
      const view = dayView(first.date, third.date);
      expect(view.cards.map((c) => c.kind)).toEqual(["turn", "turn", "turn"]);
    });

    it("marks the viewed day as selected and today's as today", () => {
      const view = dayView(first.date, second.date);
      expect(view.cards).toMatchObject([
        { isSelected: true, isToday: false },
        { isSelected: false, isToday: true },
        { kind: "hidden" },
      ]);
    });

    it("shows each turn's song from its playlist position", () => {
      const view = dayView(third.date, third.date);
      expect(songNames(view)).toEqual(
        turns.map((t) => `Song ${t.playlistPositions[0]}`),
      );
    });

    it("shows no song when it hasn't been added yet", () => {
      const playlist = playlistWith(second.playlistPositions[0]);
      const view = dayView(second.date, second.date, playlist);
      expect(songNames(view)).toEqual([
        `Song ${first.playlistPositions[0]}`,
        undefined,
        "hidden",
      ]);
    });

    it("never exposes songs on hidden cards", () => {
      const view = dayView(first.date, first.date);
      for (const card of view.cards.slice(1)) {
        expect(card).toEqual({ kind: "hidden" });
      }
    });

    it("shows no songs when the playlist couldn't be loaded", () => {
      const view = getDayView(third.date, third.date, undefined);
      if (view.kind !== "day") throw new Error("Expected a day");
      expect(songNames(view)).toEqual([undefined, undefined, undefined]);
    });
  });

  describe("revealed", () => {
    it("is true for days before today", () => {
      expect(dayView(first.date, second.date).revealed).toBe(true);
    });

    it("is true for days before today even if their song is missing", () => {
      const view = dayView(first.date, second.date, playlistWith(0));
      expect(view.revealed).toBe(true);
    });

    it("is true for today once its song is in the playlist", () => {
      expect(dayView(second.date, second.date).revealed).toBe(true);
    });

    it("is false for today before its song is added", () => {
      const playlist = playlistWith(second.playlistPositions[0]);
      expect(dayView(second.date, second.date, playlist).revealed).toBe(false);
    });

    it("is false for today when the playlist couldn't be loaded", () => {
      const view = getDayView(second.date, second.date, undefined);
      expect(view.kind === "day" && view.revealed).toBe(false);
    });

    it("is true on a free day once any of its songs is added", () => {
      expect(dayView(undefined, "2027-12-31", playlistWith(366)).revealed).toBe(
        false,
      );
      expect(dayView(undefined, "2027-12-31", playlistWith(367)).revealed).toBe(
        true,
      );
    });

    it("is true for every day once the year is over", () => {
      const playlist = playlistWith(0);
      expect(dayView(undefined, "2028-02-01", playlist).revealed).toBe(true);
    });
  });

  describe("free days", () => {
    it("uses fixed text on the slots", () => {
      expect(dayView("2027-01-01", "2027-03-12").slots).toEqual(FREE_DAY_SLOTS);
    });

    it("has one card per song added that day", () => {
      const view = dayView("2027-01-01", "2027-03-12");
      expect(view.cards).toMatchObject([
        { kind: "free", date: "2027-01-01", isSelected: true },
        { kind: "free", date: "2027-01-01", isSelected: true },
        { kind: "free", date: "2027-01-01", isSelected: true },
      ]);
      expect(songNames(view)).toEqual(["Song 0", "Song 1", "Song 2"]);
    });

    it("uses the last three positions on December 31st", () => {
      const view = dayView(undefined, "2027-12-31");
      expect(songNames(view)).toEqual(["Song 366", "Song 367", "Song 368"]);
      expect(view.cards.every((c) => c.kind === "free" && c.isToday)).toBe(
        true,
      );
    });
  });
});
