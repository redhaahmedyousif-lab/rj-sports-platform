import type { MatchStatus } from "@/types/database";
import { seasonYear } from "./api-football";
import { isNinjasLeague } from "./catalog";
import type { MatchPatch, ProviderFixture, ProviderLeague, ProviderStanding, ProviderTeam, SyncProvider } from "./types";

/**
 * مزوّد API Ninjas (Football/Soccer) — تحويل صرف قابل للاختبار + جلب HTTP.
 * التوثيق: https://api-ninjas.com/api/football — الترويسة X-Api-Key، المفتاح API_NINJAS_KEY.
 * الخطة المجانية: مباريات ونتائج وجداول الموسم الحالي فقط. النتيجة/الدقيقة أثناء اللعب للمشتركين
 * (تصل نصاً بدل رقم) — نعيدها null فيُبقي المحرك القيمة الحالية بدل تصفيرها.
 * لا يغطي دوري نجوم العراق.
 */

export { NINJAS_FEATURED, NINJAS_LEAGUES, NINJAS_SUGGEST, isNinjasLeague } from "./catalog";

export const NINJAS = "api-ninjas";
export const ninjasRef = (id: string) => `${NINJAS}:${id}`;


export interface NinjasTeam {
  team_id: string;
  name: string;
  abbreviation?: string | null;
}

export interface NinjasMatch {
  game_id: string;
  league: string;
  season: number;
  round?: string | number | null;
  date: string; // YYYY-MM-DD
  start_time?: string | null; // ISO
  status: string;
  status_detail?: string | null;
  clock?: unknown;
  home_team: NinjasTeam;
  away_team: NinjasTeam;
  home_score?: unknown;
  away_score?: unknown;
  penalty_scores?: unknown;
  venue?: { name?: string | null } | null;
}

export interface NinjasStanding {
  team: NinjasTeam;
  games_played?: number;
  wins?: number;
  draws?: number;
  losses?: number;
  points?: number;
  goals_for?: number;
  goals_against?: number;
  league_rank?: number;
}

/** حالة المزوّد → حالة المنصة */
export function mapNinjasStatus(status: string, detail?: string | null): MatchStatus {
  switch (status) {
    case "in_progress":
      if (detail && /half\s*-?\s*time|^HT$/i.test(detail)) return "halftime";
      if (detail && /penalt|shootout/i.test(detail)) return "penalties";
      return "live";
    case "final":
      return "finished";
    case "postponed":
    case "suspended":
      return "postponed";
    case "canceled":
    case "cancelled":
      return "cancelled";
    default: // scheduled / delayed
      return "scheduled";
  }
}

/** رقم صالح فقط — النص «للمشتركين فقط» أو null → null */
export function numOrNull(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return Math.max(0, Math.trunc(v));
  if (typeof v === "string" && /^\d{1,3}$/.test(v.trim())) return Number(v.trim());
  return null;
}

function clockMinute(clock: unknown): number | null {
  if (typeof clock === "number") return Math.min(130, Math.max(0, Math.trunc(clock)));
  if (typeof clock === "string") {
    const m = /^(\d{1,3})/.exec(clock.trim());
    if (m) return Math.min(130, Number(m[1]));
  }
  return null;
}

function mapNinjasRound(round: NinjasMatch["round"]): string | null {
  if (round === null || round === undefined || round === "") return null;
  const s = String(round);
  if (/^\d+$/.test(s)) return `الجولة ${s}`;
  const n = /(?:round|matchday|week)\s*(\d+)/i.exec(s);
  if (n) return `الجولة ${n[1]}`;
  return s.slice(0, 60);
}

const team = (t: NinjasTeam): ProviderTeam => ({ ref: ninjasRef(t.team_id), name: t.name, logo: null });

export function toNinjasPatch(m: NinjasMatch): MatchPatch {
  const status = mapNinjasStatus(m.status, m.status_detail);
  const started = status === "live" || status === "halftime" || status === "penalties" || status === "finished";
  const kickoff = m.start_time && !Number.isNaN(Date.parse(m.start_time)) ? new Date(m.start_time) : new Date(`${m.date}T12:00:00Z`);
  return {
    kickoff_at: kickoff.toISOString(),
    status,
    minute: status === "live" ? clockMinute(m.clock) : status === "halftime" ? 45 : status === "finished" ? 90 : null,
    // قبل الانطلاق: 0. بعده: الرقم إن توفّر، وإلا null (يُبقي المحرك القيمة الحالية)
    home_score: started ? numOrNull(m.home_score) : 0,
    away_score: started ? numOrNull(m.away_score) : 0,
    round: mapNinjasRound(m.round),
    venue: m.venue?.name?.slice(0, 120) || null,
  };
}

export function toNinjasFixture(m: NinjasMatch): ProviderFixture {
  return { ref: ninjasRef(m.game_id), home: team(m.home_team), away: team(m.away_team), patch: toNinjasPatch(m) };
}

export function toNinjasStanding(r: NinjasStanding, index: number): ProviderStanding {
  const n = (v: number | undefined) => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.trunc(v)) : 0);
  return {
    team: team(r.team),
    position: Math.min(99, Math.max(1, r.league_rank ?? index + 1)),
    played: n(r.games_played),
    won: n(r.wins),
    drawn: n(r.draws),
    lost: n(r.losses),
    goals_for: n(r.goals_for),
    goals_against: n(r.goals_against),
    points: typeof r.points === "number" ? Math.trunc(r.points) : 0,
  };
}

const BASE = "https://api.api-ninjas.com/v1/";
const PAGE = 50;
const MAX_PAGES = 30; // سقف أمان: 1500 مباراة للموسم

async function get<T>(path: string, params: Record<string, string>, key: string): Promise<T> {
  const url = new URL(path, BASE);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const res = await fetch(url, { headers: { "X-Api-Key": key }, cache: "no-store", signal: AbortSignal.timeout(15_000) });
  if (!res.ok) {
    let detail = "";
    try {
      detail = String(((await res.json()) as { error?: string }).error ?? "").slice(0, 160);
    } catch {}
    throw new Error(`api-ninjas HTTP ${res.status}${detail ? `: ${detail}` : ""}`);
  }
  return (await res.json()) as T;
}

/** كل مباريات الموسم الحالي للبطولة (صفحات من 50) */
export async function fetchNinjasMatches(league: string, season: number, key: string): Promise<NinjasMatch[]> {
  const all: NinjasMatch[] = [];
  for (let page = 0; page < MAX_PAGES; page++) {
    const rows = await get<NinjasMatch[]>("soccermatches", { league, season: String(season), offset: String(page * PAGE) }, key);
    if (!Array.isArray(rows)) break;
    all.push(...rows);
    if (rows.length < PAGE) break;
  }
  // إزالة التكرار إن تداخلت الصفحات
  return [...new Map(all.map((m) => [m.game_id, m])).values()];
}

/** محوّل API Ninjas للمحرك الموحّد */
export const apiNinjas: SyncProvider = {
  id: "api-ninjas",
  label: "API Ninjas",
  envKey: "API_NINJAS_KEY",
  validateLeagueId: isNinjasLeague,
  async fetchFixtures(league: ProviderLeague, key: string) {
    const rows = await fetchNinjasMatches(league.externalId, seasonYear(league.season), key);
    return rows.filter((m) => m.game_id && m.home_team?.team_id && m.away_team?.team_id).map(toNinjasFixture);
  },
  async fetchStandings(league: ProviderLeague, key: string) {
    const rows = await get<NinjasStanding[]>("soccerstandings", { league: league.externalId, season: String(seasonYear(league.season)) }, key);
    return (Array.isArray(rows) ? rows : []).filter((r) => r.team?.team_id).map(toNinjasStanding);
  },
};
