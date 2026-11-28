import type { MatchStatus } from "@/types/database";
import type { MatchPatch, ProviderFixture, ProviderLeague, ProviderStanding, SyncProvider } from "./types";

export type { MatchPatch } from "./types";

/**
 * مزوّد API-Football (api-sports.io) — تحويل صرف (بدون قاعدة بيانات) قابل للاختبار + جلب HTTP.
 * التوثيق: https://www.api-football.com/documentation-v3#tag/Fixtures
 * المفتاح: API_FOOTBALL_KEY (لوحة api-sports.io ← Account). الخطة المجانية: 100 طلب/يوم.
 */

export const PROVIDER = "api-football";
export const ref = (id: number | string) => `${PROVIDER}:${id}`;

export interface ApiFixture {
  fixture: {
    id: number;
    date: string; // ISO مع المنطقة الزمنية
    venue?: { name?: string | null } | null;
    status: { short: string; elapsed?: number | null; extra?: number | null };
  };
  league: { round?: string | null };
  teams: {
    home: { id: number; name: string; logo?: string | null };
    away: { id: number; name: string; logo?: string | null };
  };
  goals: { home: number | null; away: number | null };
}

/** رموز الحالة لدى المزود → حالات المنصة */
export function mapStatus(short: string): MatchStatus {
  switch (short) {
    case "1H":
    case "2H":
    case "ET":
    case "BT": // استراحة قبل الأشواط الإضافية
    case "LIVE":
    case "INT": // توقف مؤقت
      return "live";
    case "HT":
      return "halftime";
    case "P":
      return "penalties";
    case "FT":
    case "AET":
    case "PEN":
    case "AWD":
    case "WO":
      return "finished";
    case "PST":
    case "SUSP":
      return "postponed";
    case "CANC":
    case "ABD":
      return "cancelled";
    default: // TBD / NS
      return "scheduled";
  }
}

/** «Regular Season - 14» → «الجولة 14»، وأدوار الكؤوس كما هي */
export function mapRound(round: string | null | undefined): string | null {
  if (!round) return null;
  const regular = /Regular Season\s*-\s*(\d+)/i.exec(round);
  if (regular) return `الجولة ${regular[1]}`;
  const map: Record<string, string> = {
    "Round of 16": "دور الـ16",
    "Quarter-finals": "ربع النهائي",
    "Semi-finals": "نصف النهائي",
    Final: "النهائي",
  };
  return map[round] ?? round.slice(0, 60);
}

/** الموسم في المنصة «2026-2027» → سنة البداية لدى المزود 2026 */
export function seasonYear(season: string | null | undefined, now = new Date()): number {
  const m = /^(\d{4})/.exec(season ?? "");
  if (m) return Number(m[1]);
  // بدون موسم: المواسم تبدأ صيفاً — قبل يوليو نعود للسنة السابقة
  return now.getUTCMonth() < 6 ? now.getUTCFullYear() - 1 : now.getUTCFullYear();
}

/** الحقول التي تُحدّثها المزامنة فقط — لا تلمس البث ولا المميزة ولا الملخص ولا الإحصائيات */
export function toMatchPatch(f: ApiFixture): MatchPatch {
  const status = mapStatus(f.fixture.status.short);
  const started = status === "live" || status === "halftime" || status === "penalties" || status === "finished";
  const elapsed = f.fixture.status.elapsed ?? null;
  return {
    kickoff_at: new Date(f.fixture.date).toISOString(),
    status,
    minute: status === "live" ? Math.min(130, Math.max(0, elapsed ?? 0)) : status === "halftime" ? 45 : status === "finished" ? 90 : null,
    home_score: started ? Math.max(0, f.goals.home ?? 0) : 0,
    away_score: started ? Math.max(0, f.goals.away ?? 0) : 0,
    round: mapRound(f.league.round),
    venue: f.fixture.venue?.name?.slice(0, 120) || null,
  };
}

const ymd = (d: Date) => d.toISOString().slice(0, 10);

/** مباريات بطولة في نافذة زمنية (افتراضياً: من 3 أيام مضت حتى 14 يوماً قادماً) */
export async function fetchFixtures({
  leagueId,
  season,
  key,
  from = new Date(Date.now() - 3 * 86400_000),
  to = new Date(Date.now() + 14 * 86400_000),
  host = process.env.API_FOOTBALL_HOST || "v3.football.api-sports.io",
}: {
  leagueId: string;
  season: number;
  key: string;
  from?: Date;
  to?: Date;
  host?: string;
}): Promise<ApiFixture[]> {
  const url = new URL(`https://${host}/fixtures`);
  url.searchParams.set("league", leagueId);
  url.searchParams.set("season", String(season));
  url.searchParams.set("from", ymd(from));
  url.searchParams.set("to", ymd(to));

  const res = await fetch(url, {
    headers: { "x-apisports-key": key },
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`api-football HTTP ${res.status}`);
  const body = (await res.json()) as { response?: ApiFixture[]; errors?: Record<string, string> | string[] };
  const errors = body.errors && (Array.isArray(body.errors) ? body.errors : Object.values(body.errors));
  if (errors && errors.length) throw new Error(`api-football: ${errors.join(" · ").slice(0, 200)}`);
  return body.response ?? [];
}

/** مباراة المزوّد → الصيغة الموحّدة */
export function toProviderFixture(f: ApiFixture): ProviderFixture {
  const team = (t: ApiFixture["teams"]["home"]) => ({ ref: ref(t.id), name: t.name, logo: t.logo?.startsWith("https://") ? t.logo : null });
  return { ref: ref(f.fixture.id), home: team(f.teams.home), away: team(f.teams.away), patch: toMatchPatch(f) };
}

export interface ApiStandingRow {
  rank: number;
  points: number;
  team: { id: number; name: string; logo?: string | null };
  all: { played: number; win: number; draw: number; lose: number; goals: { for: number; against: number } };
}

export function toProviderStanding(r: ApiStandingRow): ProviderStanding {
  return {
    team: { ref: ref(r.team.id), name: r.team.name, logo: r.team.logo?.startsWith("https://") ? r.team.logo : null },
    position: r.rank,
    played: r.all.played ?? 0,
    won: r.all.win ?? 0,
    drawn: r.all.draw ?? 0,
    lost: r.all.lose ?? 0,
    goals_for: r.all.goals?.for ?? 0,
    goals_against: r.all.goals?.against ?? 0,
    points: r.points ?? 0,
  };
}

async function fetchStandingsRaw(leagueId: string, season: number, key: string): Promise<ApiStandingRow[]> {
  const host = process.env.API_FOOTBALL_HOST || "v3.football.api-sports.io";
  const url = new URL(`https://${host}/standings`);
  url.searchParams.set("league", leagueId);
  url.searchParams.set("season", String(season));
  const res = await fetch(url, { headers: { "x-apisports-key": key }, cache: "no-store", signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`api-football HTTP ${res.status}`);
  const body = (await res.json()) as {
    response?: { league?: { standings?: ApiStandingRow[][] } }[];
    errors?: Record<string, string> | string[];
  };
  const errors = body.errors && (Array.isArray(body.errors) ? body.errors : Object.values(body.errors));
  if (errors && errors.length) throw new Error(`api-football: ${errors.join(" · ").slice(0, 200)}`);
  // البطولات ذات المجموعات تُعيد عدة جداول — نجمعها كلها
  return (body.response?.[0]?.league?.standings ?? []).flat();
}

/** محوّل API-Football للمحرك الموحّد */
export const apiFootball: SyncProvider = {
  id: "api-football",
  label: "API-Football",
  envKey: "API_FOOTBALL_KEY",
  validateLeagueId: (id) => /^\d{1,8}$/.test(id),
  async fetchFixtures(league: ProviderLeague, key: string) {
    const rows = await fetchFixtures({ leagueId: league.externalId, season: seasonYear(league.season), key });
    return rows.map(toProviderFixture);
  },
  async fetchStandings(league: ProviderLeague, key: string) {
    const rows = await fetchStandingsRaw(league.externalId, seasonYear(league.season), key);
    return rows.map(toProviderStanding);
  },
};
