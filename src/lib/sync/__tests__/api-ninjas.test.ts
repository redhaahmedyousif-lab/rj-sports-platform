import { describe, expect, it } from "vitest";
import { isNinjasLeague, mapNinjasStatus, numOrNull, toNinjasFixture, toNinjasPatch, toNinjasStanding, type NinjasMatch } from "../api-ninjas";
import { NINJAS_SUGGEST } from "../catalog";

// شكل حقيقي من استجابة /v1/soccermatches (الخطة المجانية)
const match = (over: Partial<NinjasMatch> = {}): NinjasMatch => ({
  game_id: "saudiproleague-20261106-nsr-haz",
  league: "saudiproleague",
  season: 2026,
  round: null,
  date: "2026-11-28",
  start_time: "2026-11-28T12:15:00Z",
  status: "scheduled",
  status_detail: null,
  home_team: { team_id: "soccer-al-hazem", name: "Al Hazem", abbreviation: "HAZ" },
  away_team: { team_id: "soccer-al-nassr", name: "Al Nassr", abbreviation: "NSR" },
  home_score: null,
  away_score: null,
  venue: { name: "King Abdullah Sport City Stadium" },
  ...over,
});

describe("api-ninjas mapping", () => {
  it("maps provider statuses", () => {
    expect(mapNinjasStatus("scheduled")).toBe("scheduled");
    expect(mapNinjasStatus("delayed")).toBe("scheduled");
    expect(mapNinjasStatus("in_progress")).toBe("live");
    expect(mapNinjasStatus("in_progress", "Halftime")).toBe("halftime");
    expect(mapNinjasStatus("in_progress", "Penalty shootout")).toBe("penalties");
    expect(mapNinjasStatus("final")).toBe("finished");
    expect(mapNinjasStatus("postponed")).toBe("postponed");
    expect(mapNinjasStatus("suspended")).toBe("postponed");
    expect(mapNinjasStatus("canceled")).toBe("cancelled");
  });

  it("builds a namespaced fixture with only schedule/score fields", () => {
    const f = toNinjasFixture(match());
    expect(f.ref).toBe("api-ninjas:saudiproleague-20261106-nsr-haz");
    expect(f.home.ref).toBe("api-ninjas:soccer-al-hazem");
    expect(f.patch).toEqual({
      kickoff_at: "2026-11-28T12:15:00.000Z",
      status: "scheduled",
      minute: null,
      home_score: 0,
      away_score: 0,
      round: null,
      venue: "King Abdullah Sport City Stadium",
    });
    expect(Object.keys(f.patch)).not.toContain("stream_url");
  });

  it("takes final scores", () => {
    expect(toNinjasPatch(match({ status: "final", home_score: 1, away_score: 2 }))).toMatchObject({ status: "finished", minute: 90, home_score: 1, away_score: 2 });
  });

  it("returns null (keep existing) for premium-only live scores instead of zeroing", () => {
    const premium = "This field is for premium subscribers only.";
    const p = toNinjasPatch(match({ status: "in_progress", home_score: premium, away_score: premium, clock: premium }));
    expect(p).toMatchObject({ status: "live", minute: null, home_score: null, away_score: null });
    expect(numOrNull("2")).toBe(2);
    expect(numOrNull(-1)).toBe(0);
  });

  it("falls back to midday UTC when start time is missing and maps rounds", () => {
    expect(toNinjasPatch(match({ start_time: null, round: 14 })).kickoff_at).toBe("2026-11-28T12:00:00.000Z");
    expect(toNinjasPatch(match({ round: 14 })).round).toBe("الجولة 14");
    expect(toNinjasPatch(match({ round: "Matchday 3" })).round).toBe("الجولة 3");
  });

  it("maps standings rows", () => {
    expect(
      toNinjasStanding(
        { team: { team_id: "soccer-al-hilal", name: "Al Hilal" }, games_played: 11, wins: 10, draws: 0, losses: 1, points: 30, goals_for: 32, goals_against: 9, league_rank: 1 },
        0,
      ),
    ).toEqual({
      team: { ref: "api-ninjas:soccer-al-hilal", name: "Al Hilal", logo: null },
      position: 1,
      played: 11,
      won: 10,
      drawn: 0,
      lost: 1,
      goals_for: 32,
      goals_against: 9,
      points: 30,
    });
  });

  it("validates league ids against the provider catalog", () => {
    expect(isNinjasLeague("saudiproleague")).toBe(true);
    expect(isNinjasLeague("acl")).toBe(true);
    expect(isNinjasLeague("iraqistarsleague")).toBe(false);
    for (const id of Object.values(NINJAS_SUGGEST)) expect(isNinjasLeague(id)).toBe(true);
  });
});
