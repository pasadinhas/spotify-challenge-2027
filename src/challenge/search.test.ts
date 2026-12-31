import { describe, expect, it } from "vitest";
import { isChallengeDay } from "@/lib/schedule";
import type { Playlist, Track } from "@/lib/spotify";
import { isArchived } from "./playlist";
import { schedule } from "./schedule";
import { normalize, searchPlaylists } from "./search";
import { MAX_RESULTS } from "./search-api";

function playlistOf(tracks: [name: string, ...artists: string[]][]): Playlist {
  return {
    id: "test",
    name: "Test",
    description: "",
    ownerName: "",
    public: true,
    url: "",
    snapshotId: "",
    items: tracks.map(([name, ...artists], position) => ({
      position,
      addedAt: "",
      addedBy: null,
      track: { id: `${position}`, name, artists } as Track,
    })),
  };
}

const names = (r: ReturnType<typeof searchPlaylists>) =>
  r.results.map((x) => `${x.year} ${x.track.name}`);

const past = playlistOf([
  ["Amor de Ferro", "Diogo Piçarra", "Pedro Abrunhosa"],
  ["Rei do Bairro Alto", "Pedro Abrunhosa"],
  ["Lovefool", "The Cardigans"],
  ["Canção do Engate", "António Variações"],
]);

describe("searchPlaylists", () => {
  const search = (q: string) =>
    searchPlaylists(q, [{ year: 2025, playlist: past }], "2027-06-01");

  it("matches titles and artists, ignoring case and accents", () => {
    expect(names(search("LOVEFOOL"))).toEqual(["2025 Lovefool"]);
    expect(names(search("antonio"))).toEqual(["2025 Canção do Engate"]);
    expect(names(search("cancao"))).toEqual(["2025 Canção do Engate"]);
  });

  it("needs every word, across title and artists", () => {
    expect(names(search("rei abrunhosa"))).toEqual(["2025 Rei do Bairro Alto"]);
    expect(search("rei cardigans").total).toBe(0);
  });

  it("ranks prefix matches before matches inside words", () => {
    const folds = playlistOf([["Unfold"], ["The Fold"], ["Fold"]]);
    const r = searchPlaylists("fold", [{ year: 2025, playlist: folds }], "");
    expect(names(r)).toEqual(["2025 Fold", "2025 The Fold", "2025 Unfold"]);
  });

  it("puts newer years first on equal matches", () => {
    const r = searchPlaylists(
      "lovefool",
      [
        { year: 2025, playlist: past },
        { year: 2026, playlist: past },
      ],
      "2027-06-01",
    );
    expect(names(r)).toEqual(["2026 Lovefool", "2025 Lovefool"]);
  });

  it("says who added the song", () => {
    const playlist = playlistOf([["Lovefool"], ["Lovefool"]]);
    playlist.items[0].addedBy = "1167349358";
    playlist.items[1].addedBy = "someone-else";
    const r = searchPlaylists("lovefool", [{ year: 2025, playlist }], "");

    expect(r.results.map((x) => x.addedBy)).toEqual(["Daniel", null]);
  });

  it("caps the results but reports the total", () => {
    const many = playlistOf(
      Array.from({ length: MAX_RESULTS + 5 }, () => ["Same"]),
    );
    const r = searchPlaylists("same", [{ year: 2025, playlist: many }], "");
    expect(r.results).toHaveLength(MAX_RESULTS);
    expect(r.total).toBe(MAX_RESULTS + 5);
  });

  it("ignores blank queries", () => {
    expect(search("   ").total).toBe(0);
  });

  it("hides this year's songs for days after today", () => {
    const year = playlistOf(
      Array.from({ length: schedule.playlistLength }, () => ["Song"]),
    );
    const today = "2027-03-12";
    const r = searchPlaylists("song", [{ year: 2027, playlist: year }], today);

    expect(r.results.every((x) => x.date !== null && x.date <= today)).toBe(
      true,
    );
    const visibleDays = schedule.days.filter((d) => d.date <= today);
    expect(r.total).toBe(
      visibleDays.reduce((n, d) => n + d.playlistPositions.length, 0),
    );
  });

  it("says when and whose turn it was this year", () => {
    const turn = schedule.days.filter(isChallengeDay)[0];
    const year = playlistOf(
      Array.from({ length: schedule.playlistLength }, (_, p) => [
        turn.playlistPositions.includes(p) ? "Turn" : "Other",
      ]),
    );
    const [result] = searchPlaylists(
      "turn",
      [{ year: 2027, playlist: year }],
      "2027-12-31",
    ).results;
    expect(result).toMatchObject({ date: turn.date, addedBy: turn.player });
  });
});

describe("normalize", () => {
  it("lowercases and strips accents", () => {
    expect(normalize("João Ñandú ÇÃO")).toBe("joao nandu cao");
  });
});

describe("isArchived", () => {
  it("archives a year a week after it ends", () => {
    expect(isArchived(2026, "2026-12-31")).toBe(false);
    expect(isArchived(2026, "2027-01-07")).toBe(false);
    expect(isArchived(2026, "2027-01-08")).toBe(true);
  });
});
