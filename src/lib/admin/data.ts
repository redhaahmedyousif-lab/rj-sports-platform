import "server-only";
import type { Banner, League, Match, MatchEvent, MatchStats, NewsItem, StandingRow, StreamServer, Team } from "@/types/database";
import { createClient } from "@/lib/supabase/server";
import { addDays, todayKey } from "@/lib/utils/date";
import { zonedInputToIso } from "@/lib/utils/zoned-time";

export interface AdminStats {
  totalMatches: number;
  todayMatches: number;
  liveMatches: number;
  streamingNow: number;
  premiumUsers: number;
  totalUsers: number;
}

/** إحصائيات لوحة التحكم — استعلامات count فقط (بدون جلب الصفوف) */
export async function getAdminStats(): Promise<AdminStats> {
  const supabase = await createClient();
  const today = todayKey();
  const nowIso = new Date().toISOString();
  const count = (q: PromiseLike<{ count: number | null; error: unknown }>) => Promise.resolve(q).then((r) => r.count ?? 0);

  const [totalMatches, todayMatches, liveMatches, streamingNow, premiumUsers, totalUsers] = await Promise.all([
    count(supabase.from("matches").select("*", { count: "exact", head: true })),
    count(
      supabase
        .from("matches")
        .select("*", { count: "exact", head: true })
        .gte("kickoff_at", zonedInputToIso(`${today}T00:00`)!)
        .lt("kickoff_at", zonedInputToIso(`${addDays(today, 1)}T00:00`)!),
    ),
    count(supabase.from("matches").select("*", { count: "exact", head: true }).in("status", ["live", "halftime", "penalties"])),
    count(
      supabase
        .from("matches")
        .select("*", { count: "exact", head: true })
        .in("status", ["live", "halftime", "penalties"])
        .not("stream_url", "is", null),
    ),
    count(
      supabase
        .from("profiles")
        .select("*", { count: "exact", head: true })
        .eq("is_premium", true)
        .or(`premium_until.is.null,premium_until.gt.${nowIso}`),
    ),
    count(supabase.from("profiles").select("*", { count: "exact", head: true })),
  ]);

  return { totalMatches, todayMatches, liveMatches, streamingNow, premiumUsers, totalUsers };
}

export interface AdminMatchRow extends Match {
  league: Pick<League, "id" | "name">;
  home_team: Pick<Team, "id" | "name" | "short_name">;
  away_team: Pick<Team, "id" | "name" | "short_name">;
}

const ROW_SELECT = `*, league:leagues(id,name), home_team:teams!matches_home_team_id_fkey(id,name,short_name), away_team:teams!matches_away_team_id_fkey(id,name,short_name)`;

export type MatchListFilter = "upcoming" | "live" | "finished" | "all";

export async function listAdminMatches(filter: MatchListFilter, q?: string, leagueId?: string): Promise<AdminMatchRow[]> {
  const supabase = await createClient();
  let query = supabase.from("matches").select(ROW_SELECT).limit(300);
  if (leagueId && /^[0-9a-f-]{36}$/i.test(leagueId)) query = query.eq("league_id", leagueId);

  if (filter === "live") query = query.in("status", ["live", "halftime", "penalties"]).order("kickoff_at");
  else if (filter === "upcoming") query = query.in("status", ["scheduled", "postponed"]).order("kickoff_at");
  else if (filter === "finished") query = query.in("status", ["finished", "cancelled"]).order("kickoff_at", { ascending: false });
  else query = query.order("kickoff_at", { ascending: false });

  const { data, error } = await query;
  if (error) throw new Error(error.message);
  let rows = (data ?? []) as AdminMatchRow[];

  const term = q?.trim();
  if (term) {
    rows = rows.filter((m) =>
      [m.home_team.name, m.away_team.name, m.league.name, m.home_team.short_name ?? "", m.away_team.short_name ?? "", m.round ?? "", m.venue ?? ""].some((s) =>
        s.toLowerCase().includes(term.toLowerCase()),
      ),
    );
  }
  return rows;
}

export interface AdminMatchDetails extends AdminMatchRow {
  stats: MatchStats;
  events: MatchEvent[];
  servers: StreamServer[];
}

export async function getAdminMatch(id: string): Promise<AdminMatchDetails | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const [{ data: match }, { data: events }, { data: servers }] = await Promise.all([
    supabase.from("matches").select(ROW_SELECT).eq("id", id).maybeSingle(),
    supabase.from("match_events").select("*").eq("match_id", id).order("minute", { ascending: false }).order("created_at", { ascending: false }),
    supabase.from("stream_servers").select("*").eq("match_id", id).order("priority"),
  ]);
  if (!match) return null;
  return {
    ...(match as AdminMatchRow),
    stats: (match as { stats?: MatchStats }).stats ?? {},
    events: (events ?? []) as MatchEvent[],
    servers: (servers ?? []) as StreamServer[],
  };
}

export async function getCatalog(): Promise<{ leagues: League[]; teams: Team[] }> {
  const supabase = await createClient();
  const [{ data: leagues }, { data: teams }] = await Promise.all([
    supabase.from("leagues").select("*").order("priority").order("name"),
    supabase.from("teams").select("*").order("name"),
  ]);
  return { leagues: (leagues ?? []) as League[], teams: (teams ?? []) as Team[] };
}

// ---------------- إدارة المحتوى ----------------

export interface LeagueWithCounts extends League {
  matches_count: number;
  teams_count: number;
}

/** البطولات مع عدد المباريات والفرق (لتأكيد الحذف وعرض الحجم) */
export async function listLeaguesWithCounts(): Promise<LeagueWithCounts[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("leagues")
    .select("*, matches!matches_league_id_fkey(count), teams!teams_league_id_fkey(count)")
    .order("priority")
    .order("name");
  if (error) throw new Error(error.message);
  return (data ?? []).map((l) => {
    const { matches, teams, ...rest } = l as League & { matches: { count: number }[]; teams: { count: number }[] };
    return { ...rest, matches_count: matches?.[0]?.count ?? 0, teams_count: teams?.[0]?.count ?? 0 };
  });
}

export interface TeamWithUsage extends Team {
  matches_count: number;
  /** معرّفات المزوّدين الإضافية (team_refs — بعد 0011) */
  extra_refs: string[];
}

/** الفرق مع عدد مبارياتها (حذف الفريق ممنوع إذا كان له مباريات) */
export async function listTeamsWithUsage(leagueId?: string, q?: string): Promise<TeamWithUsage[]> {
  const supabase = await createClient();
  let query = supabase.from("teams").select("*").order("name").limit(500);
  if (leagueId === "none") query = query.is("league_id", null);
  else if (leagueId && /^[0-9a-f-]{36}$/i.test(leagueId)) query = query.eq("league_id", leagueId);
  const term = q?.trim();
  if (term) query = query.ilike("name", `%${term.replace(/[%_,()]/g, "")}%`);

  const [{ data: teams, error }, { data: rows }, { data: refs }] = await Promise.all([
    query,
    supabase.from("matches").select("home_team_id, away_team_id").limit(10000),
    // قبل migration 0011 يعود خطأ فتُعامل كقائمة فارغة
    supabase.from("team_refs").select("ref, team_id").limit(5000),
  ]);
  const extra = new Map<string, string[]>();
  for (const r of refs ?? []) extra.set(r.team_id as string, [...(extra.get(r.team_id as string) ?? []), r.ref as string]);
  if (error) throw new Error(error.message);
  const usage = new Map<string, number>();
  for (const m of rows ?? []) {
    usage.set(m.home_team_id, (usage.get(m.home_team_id) ?? 0) + 1);
    usage.set(m.away_team_id, (usage.get(m.away_team_id) ?? 0) + 1);
  }
  return ((teams ?? []) as Team[]).map((t) => ({ ...t, matches_count: usage.get(t.id) ?? 0, extra_refs: extra.get(t.id) ?? [] }));
}

export interface AdminNewsRow extends NewsItem {
  league: Pick<League, "id" | "name"> | null;
}

export async function listAdminNews(q?: string): Promise<AdminNewsRow[]> {
  const supabase = await createClient();
  let query = supabase.from("news").select("*, league:leagues(id,name)").order("published_at", { ascending: false }).limit(200);
  const term = q?.trim();
  if (term) query = query.ilike("title", `%${term.replace(/[%_,()]/g, "")}%`);
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (data ?? []) as AdminNewsRow[];
}

export async function getAdminNews(id: string): Promise<NewsItem | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("news").select("*").eq("id", id).maybeSingle();
  return (data as NewsItem | null) ?? null;
}

export async function listAdminBanners(): Promise<Banner[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("banners").select("*").order("slot").order("priority");
  if (error) throw new Error(error.message);
  return (data ?? []) as Banner[];
}

export interface StandingsEditorData {
  teams: Team[];
  manual: StandingRow[];
  computed: StandingRow[];
}

/** فرق البطولة (المرتبطة بها أو التي لعبت فيها) + الجدول اليدوي + المحسوب من النتائج */
export async function getStandingsEditor(leagueId: string): Promise<StandingsEditorData> {
  const supabase = await createClient();
  const [{ data: linked }, { data: played }, { data: manual }, { data: computed }] = await Promise.all([
    supabase.from("teams").select("*").eq("league_id", leagueId),
    supabase.from("matches").select("home_team:teams!matches_home_team_id_fkey(*), away_team:teams!matches_away_team_id_fkey(*)").eq("league_id", leagueId).limit(2000),
    supabase.from("standings").select("*").eq("league_id", leagueId).order("position"),
    supabase.from("computed_standings").select("*").eq("league_id", leagueId),
  ]);
  const teams = new Map<string, Team>();
  for (const t of (linked ?? []) as Team[]) teams.set(t.id, t);
  for (const m of (played ?? []) as unknown as { home_team: Team; away_team: Team }[]) {
    teams.set(m.home_team.id, m.home_team);
    teams.set(m.away_team.id, m.away_team);
  }
  return {
    teams: [...teams.values()].sort((a, b) => a.name.localeCompare(b.name, "ar")),
    manual: (manual ?? []) as StandingRow[],
    computed: (computed ?? []) as StandingRow[],
  };
}

// ---------------- غرفة المباشر ----------------

export interface LiveDeskMatch extends AdminMatchRow {
  servers: StreamServer[];
}

/** المباريات الجارية + التي تنطلق خلال 3 ساعات (أو انطلق موعدها ولم تُحدَّث حالتها) */
export async function listLiveDesk(): Promise<LiveDeskMatch[]> {
  const supabase = await createClient();
  const soon = new Date(Date.now() + 3 * 3600_000).toISOString();
  const recent = new Date(Date.now() - 4 * 3600_000).toISOString();
  const { data, error } = await supabase
    .from("matches")
    .select(`${ROW_SELECT}, servers:stream_servers(*)`)
    .or(`status.in.(live,halftime,penalties),and(status.eq.scheduled,kickoff_at.lte.${soon},kickoff_at.gte.${recent})`)
    .order("kickoff_at")
    .limit(30);
  if (error) throw new Error(error.message);
  return ((data ?? []) as LiveDeskMatch[]).map((m) => ({ ...m, servers: [...(m.servers ?? [])].sort((a, b) => a.priority - b.priority) }));
}

// ---------------- الاشتراكات ----------------

export interface AdminSubscriptionRow {
  id: string;
  user_id: string;
  status: "active" | "trialing" | "past_due" | "paused" | "canceled";
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  canceled_at: string | null;
  created_at: string;
  profile: { full_name: string | null; is_premium: boolean; premium_until: string | null } | null;
}

/** الاشتراكات (قراءة فقط — الفوترة والاسترداد من لوحة Paddle) */
export async function listSubscriptions(status?: string): Promise<AdminSubscriptionRow[]> {
  const supabase = await createClient();
  let query = supabase
    .from("subscriptions")
    .select("id, user_id, status, current_period_end, cancel_at_period_end, canceled_at, created_at, profile:profiles(full_name, is_premium, premium_until)")
    .order("created_at", { ascending: false })
    .limit(300);
  if (status && ["active", "trialing", "past_due", "paused", "canceled"].includes(status)) query = query.eq("status", status);
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as AdminSubscriptionRow[];
}

// ---------------- المشرفون ----------------

export interface AdminUser {
  id: string;
  email: string;
  full_name: string | null;
  created_at: string;
  last_sign_in_at: string | null;
  is_owner: boolean;
}

export async function listAdmins(): Promise<AdminUser[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("list_admins");
  if (error) throw new Error(error.message);
  return (data ?? []) as AdminUser[];
}

// ---------------- الروابط والمزامنة والإعلانات ----------------

/** كل الروابط (المفعّلة والمعطّلة). null = الجدول غير موجود بعد (0010 لم تُطبَّق) */
export async function listAdminLinks(): Promise<import("@/types/database").SiteLink[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("site_links").select("*").order("placement").order("sort");
  if (error) return null;
  return (data ?? []) as import("@/types/database").SiteLink[];
}

export async function listAdPlacements(): Promise<import("@/types/database").AdPlacement[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("ad_placements").select("slot, mode, adsense_slot");
  if (error) return null;
  return (data ?? []) as import("@/types/database").AdPlacement[];
}

export interface SyncLeagueRow {
  id: string;
  name: string;
  slug: string | null;
  kind: string | null;
  country: string | null;
  season: string | null;
  sync_provider: string | null;
  sync_external_id: string | null;
  sync_enabled: boolean;
  sync_create_teams: boolean;
  /** undefined = migration 0011 لم تُطبَّق بعد */
  sync_standings?: boolean;
  synced_at: string | null;
}

/** إعدادات المزامنة لكل بطولة + آخر العمليات. null = 0010 لم تُطبَّق بعد */
export async function getSyncOverview(): Promise<{
  leagues: SyncLeagueRow[];
  runs: import("@/types/database").SyncRun[];
  /** false = migration 0011 (مزامنة متعددة المزوّدين) لم تُطبَّق */
  multiProvider: boolean;
} | null> {
  const supabase = await createClient();
  const [leagues, runs, refs] = await Promise.all([
    // select("*") يعمل قبل/بعد 0011
    supabase.from("leagues").select("*").order("sync_enabled", { ascending: false }).order("priority"),
    supabase.from("sync_runs").select("*").order("started_at", { ascending: false }).limit(15),
    supabase.from("team_refs").select("ref", { head: true, count: "exact" }),
  ]);
  if (leagues.error || runs.error) return null;
  const rows = (leagues.data ?? []) as SyncLeagueRow[];
  if (rows.length && !("sync_enabled" in rows[0])) return null;
  return {
    leagues: rows,
    runs: (runs.data ?? []) as import("@/types/database").SyncRun[],
    multiProvider: !refs.error && (rows.length === 0 || "sync_standings" in rows[0]),
  };
}
