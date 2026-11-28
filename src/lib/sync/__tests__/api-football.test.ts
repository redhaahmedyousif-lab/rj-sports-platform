import { describe, expect, it } from "vitest";
import { mapRound, mapStatus, ref, seasonYear, toMatchPatch, type ApiFixture } from "../api-football";

const fixture = (over: Partial<ApiFixture["fixture"]["status"]> = {}, goals = { home: 2, away: 1 }): ApiFixture => ({
  fixture: { id: 991, date: "2026-11-27T16:00:00+03:00", venue: { name: "ملعب الشعب" }, status: { short: "2H", elapsed: 67, ...over } },
  league: { round: "Regular Season - 15" },
  teams: { home: { id: 1, name: "Al Talaba" }, away: { id: 2, name: "Al Minaa" } },
  goals,
});

describe("api-football mapping", () => {
  it("maps provider statuses", () => {
    expect(mapStatus("NS")).toBe("scheduled");
    expect(mapStatus("1H")).toBe("live");
    expect(mapStatus("HT")).toBe("halftime");
    expect(mapStatus("P")).toBe("penalties");
    expect(mapStatus("FT")).toBe("finished");
    expect(mapStatus("PEN")).toBe("finished");
    expect(mapStatus("PST")).toBe("postponed");
    expect(mapStatus("CANC")).toBe("cancelled");
  });
  it("maps rounds to Arabic", () => {
    expect(mapRound("Regular Season - 15")).toBe("الجولة 15");
    expect(mapRound("Semi-finals")).toBe("نصف النهائي");
    expect(mapRound(null)).toBeNull();
  });
  it("derives the provider season year", () => {
    expect(seasonYear("2026-2027")).toBe(2026);
    expect(seasonYear(null, new Date("2026-11-21T00:00:00Z"))).toBe(2026);
    expect(seasonYear(null, new Date("2027-03-01T00:00:00Z"))).toBe(2026);
  });
  it("builds a patch with only schedule/score fields", () => {
    const patch = toMatchPatch(fixture());
    expect(patch).toEqual({
      kickoff_at: "2026-11-27T13:00:00.000Z",
      status: "live",
      minute: 67,
      home_score: 2,
      away_score: 1,
      round: "الجولة 15",
      venue: "ملعب الشعب",
    });
    // لا حقول بث/مميزة/ملخص — المزامنة لا تلمسها
    expect(Object.keys(patch)).not.toContain("stream_url");
    expect(Object.keys(patch)).not.toContain("is_featured");
  });
  it("keeps scores at zero before kickoff", () => {
    const patch = toMatchPatch(fixture({ short: "NS", elapsed: null }, { home: null as unknown as number, away: null as unknown as number }));
    expect(patch).toMatchObject({ status: "scheduled", minute: null, home_score: 0, away_score: 0 });
  });
  it("namespaces external references", () => {
    expect(ref(991)).toBe("api-football:991");
  });
});
