import "server-only";
import { cache } from "react";
import type {
  Banner,
  BannerSlot,
  League,
  MatchWithRelations,
  NewsWithLeague,
  StandingRow,
  StandingWithTeam,
  Team,
} from "@/types/database";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

/**
 * بيانات المحتوى العامة: الأخبار، البطولات، الترتيب، البانرات.
 * بدون Supabase (وضع العرض) تُرجع قوائم فارغة — الصفحات تعرض حالة «لا يوجد محتوى».
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const MATCH_SELECT = `
  *,
  league:leagues(*),
  home_team:teams!matches_home_team_id_fkey(*),
  away_team:teams!matches_away_team_id_fkey(*),
  servers:stream_servers(id,label,url,quality,commentary,note,status,priority,premium_only)
`;

// ---------------- الأخبار ----------------

export const NEWS_PAGE_SIZE = 12;

export async function listNews({
  leagueId,
  matchId,
  page = 1,
  limit = NEWS_PAGE_SIZE,
}: { leagueId?: string; matchId?: string; page?: number; limit?: number } = {}): Promise<{ items: NewsWithLeague[]; hasMore: boolean }> {
  if (!isSupabaseConfigured) return { items: [], hasMore: false };
  const supabase = await createClient();
  const from = (Math.max(1, page) - 1) * limit;
  // RLS تعرض المنشور فقط (is_published و published_at <= now)
  let query = supabase
    .from("news")
    .select("*, league:leagues(id,name,slug)")
    .order("is_pinned", { ascending: false })
    .order("published_at", { ascending: false })
    .range(from, from + limit); // صف إضافي لمعرفة وجود صفحة تالية
  if (leagueId && UUID.test(leagueId)) query = query.eq("league_id", leagueId);
  if (matchId && UUID.test(matchId)) query = query.eq("match_id", matchId);

  const { data, error } = await query;
  if (error) {
    console.error("[listNews]", error.message);
    return { items: [], hasMore: false };
  }
  const rows = (data ?? []) as NewsWithLeague[];
  return { items: rows.slice(0, limit), hasMore: rows.length > limit };
}

export const getNewsBySlug = cache(async (slug: string): Promise<NewsWithLeague | null> => {
  if (!isSupabaseConfigured || !slug || slug.length > 200) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("news").select("*, league:leagues(id,name,slug)").eq("slug", slug).maybeSingle();
  return (data as NewsWithLeague | null) ?? null;
});

// ---------------- البطولات ----------------

export async function listActiveLeagues(): Promise<League[]> {
  if (!isSupabaseConfigured) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.from("leagues").select("*").eq("is_active", true).order("priority").order("name");
  if (error) {
    console.error("[listActiveLeagues]", error.message);
    return [];
  }
  return (data ?? []) as League[];
}

/** البطولة بالـ slug أو بالمعرّف (الروابط القديمة/البطولات بدون slug) */
export const getLeague = cache(async (key: string): Promise<League | null> => {
  if (!isSupabaseConfigured || !key) return null;
  const supabase = await createClient();
  const column = UUID.test(key) ? "id" : "slug";
  if (column === "slug" && !/^[a-z0-9-]{1,60}$/.test(key)) return null;
  const { data } = await supabase.from("leagues").select("*").eq(column, key).maybeSingle();
  return (data as League | null) ?? null;
});

/** مباريات البطولة: القادمة (الأقرب أولاً) والنتائج (الأحدث أولاً) والجارية */
export async function getLeagueMatches(leagueId: string, limit = 30) {
  const empty = { live: [] as MatchWithRelations[], upcoming: [] as MatchWithRelations[], results: [] as MatchWithRelations[] };
  if (!isSupabaseConfigured) return empty;
  const supabase = await createClient();
  const base = () => supabase.from("matches").select(MATCH_SELECT).eq("league_id", leagueId);
  const [live, upcoming, results] = await Promise.all([
    base().in("status", ["live", "halftime", "penalties"]).order("kickoff_at"),
    base().in("status", ["scheduled", "postponed"]).order("kickoff_at").limit(limit),
    base().in("status", ["finished", "cancelled"]).order("kickoff_at", { ascending: false }).limit(limit),
  ]);
  return {
    live: (live.data ?? []) as MatchWithRelations[],
    upcoming: (upcoming.data ?? []) as MatchWithRelations[],
    results: (results.data ?? []) as MatchWithRelations[],
  };
}

// ---------------- الترتيب ----------------

/** يرتّب صفوفاً محسوبة: النقاط ← فارق الأهداف ← الأهداف المسجلة ← الاسم */
export function rankStandings(rows: (StandingRow & { team: Team })[]): StandingWithTeam[] {
  return [...rows]
    .sort(
      (a, b) =>
        b.points - a.points ||
        b.goals_for - b.goals_against - (a.goals_for - a.goals_against) ||
        b.goals_for - a.goals_for ||
        a.team.name.localeCompare(b.team.name, "ar"),
    )
    .map((r, i) => ({ ...r, position: i + 1 }));
}

/**
 * جدول الترتيب: اليدوي إن وُجد (مطابق للجدول الرسمي)، وإلا المحسوب من المباريات المنتهية.
 * source يُعرض للزائر حتى يعرف مصدر الأرقام.
 */
export async function getStandings(leagueId: string): Promise<{ rows: StandingWithTeam[]; source: "manual" | "computed" | "none"; updatedAt: string | null }> {
  if (!isSupabaseConfigured) return { rows: [], source: "none", updatedAt: null };
  const supabase = await createClient();
  const { data: manual } = await supabase.from("standings").select("*, team:teams(*)").eq("league_id", leagueId).order("position");
  if (manual && manual.length) {
    const rows = manual as (StandingWithTeam & { updated_at: string })[];
    const updatedAt = rows.reduce((max, r) => (r.updated_at > max ? r.updated_at : max), rows[0].updated_at);
    return { rows, source: "manual", updatedAt };
  }

  const { data: computed } = await supabase.from("computed_standings").select("*").eq("league_id", leagueId);
  if (!computed?.length) return { rows: [], source: "none", updatedAt: null };
  const ids = computed.map((r) => r.team_id as string);
  const { data: teams } = await supabase.from("teams").select("*").in("id", ids);
  const byId = new Map(((teams ?? []) as Team[]).map((t) => [t.id, t]));
  const rows = (computed as StandingRow[]).filter((r) => byId.has(r.team_id)).map((r) => ({ ...r, team: byId.get(r.team_id)! }));
  return { rows: rankStandings(rows), source: "computed", updatedAt: null };
}

// ---------------- البانرات ----------------

/** إعلانات كل الأماكن الفعّالة الآن — طلب واحد لكل صفحة (cache) */
const getActiveBanners = cache(async (): Promise<Banner[]> => {
  if (!isSupabaseConfigured) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.from("banners").select("*").order("priority").limit(50);
  if (error) {
    // الجدول غير موجود بعد (لم تُطبَّق 0006) — الإعلانات الافتراضية تظهر
    console.error("[banners]", error.message);
    return [];
  }
  return (data ?? []) as Banner[];
});

/** إعلان لمكان معين. index يوزّع الإعلانات على المواضع المتكررة (بين الدوريات) */
export async function getBanner(slot: BannerSlot, index = 0): Promise<Banner | null> {
  const list = (await getActiveBanners()).filter((b) => b.slot === slot);
  return list.length ? list[index % list.length] : null;
}

// ---------------- أماكن الإعلانات (0010) ----------------

const getAdPlacements = cache(async (): Promise<Map<string, import("@/types/database").AdPlacement>> => {
  if (!isSupabaseConfigured) return new Map();
  const supabase = await createClient();
  const { data, error } = await supabase.from("ad_placements").select("slot, mode, adsense_slot");
  if (error) return new Map(); // 0010 لم تُطبَّق — الوضع الافتراضي house
  return new Map(((data ?? []) as import("@/types/database").AdPlacement[]).map((p) => [p.slot, p]));
});

/** وضع مكان الإعلان: house (بانرات اللوحة، الافتراضي) / adsense / off */
export async function getAdPlacement(slot: BannerSlot): Promise<import("@/types/database").AdPlacement> {
  const p = (await getAdPlacements()).get(slot);
  return p ?? { slot, mode: "house", adsense_slot: null };
}
